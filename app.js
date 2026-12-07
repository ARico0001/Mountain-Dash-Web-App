import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://hxrhnemlxptlcvpvmpwu.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_U24SEjua7BNgn5cJID6QLQ_ZuR1Q1Vt";
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let activeUser = null;
const postJobBtn = document.getElementById("post-job-btn");
const chatToggleBtn = document.getElementById("chat-toggle-btn");

function getUsername(email) {
    if (!email) return "Member";
    return email.split("@")[0];
}

function refreshAuthControls() {
    if (!activeUser) {
        if (postJobBtn) {
            postJobBtn.disabled = true;
            postJobBtn.title = "Sign in to post a request";
            postJobBtn.classList.add("disabled");
        }
        if (chatToggleBtn) {
            chatToggleBtn.disabled = true;
            chatToggleBtn.style.display = "none";
        }
        return;
    }

    if (postJobBtn) {
        postJobBtn.disabled = false;
        postJobBtn.title = "";
        postJobBtn.classList.remove("disabled");
    }
    if (chatToggleBtn) {
        chatToggleBtn.disabled = false;
        chatToggleBtn.style.display = "inline-block";
    }
}

async function fetchMarketplaceGigs() {
    const container = document.getElementById("marketplace-container");
    const currentUserEmail = activeUser?.email || null;

    const { data: jobs, error } = await supabase
        .from("jobs")
        .select("*")
        .neq("status", "completed")
        .order("created_at", { ascending: false });

    if (error) {
        container.innerHTML = `<div class="text-danger text-center col-12 small">Error pulling board items: ${escapeHtml(error.message)}</div>`;
        return;
    }

    if (!jobs || jobs.length === 0) {
        container.innerHTML = `
            <div class="text-center text-muted py-5 col-12 bg-white rounded shadow-sm border border-dashed">
                <i class="bi bi-inboxes display-4 text-secondary mb-2 d-block"></i>
                <p class="mb-0 fw-semibold">The board is perfectly clear!</p>
                <span class="small text-muted">All tasks are currently claimed or completed.</span>
            </div>`;
        return;
    }

    container.innerHTML = jobs.map(job => {
        const externalUrl = getExternalListingUrl(job);
        let badgeStatus = externalUrl
            ? `<span class="badge bg-light text-dark border">External Listing</span>`
            : `<span class="badge bg-info text-dark">Open Marketplace</span>`;
        const regionBadge = job.region ? `<span class="badge bg-dark text-light mb-2 me-1"><i class="bi bi-geo-alt-fill me-1"></i>${escapeHtml(job.region)}</span>` : "";
        const categoryBadge = job.category ? `<span class="badge bg-secondary text-light mb-2">${escapeHtml(job.category)}</span>` : "";
        let primaryActionBtn = externalUrl
            ? `<button type="button" class="btn btn-outline-primary btn-sm w-100 fw-bold action-external-btn" data-external-url="${escapeHtml(externalUrl)}"><i class="bi bi-box-arrow-up-right me-1"></i>View External Listing</button>`
            : currentUserEmail
                ? `<button type="button" class="btn btn-success btn-sm w-100 fw-bold action-claim-btn" data-job-id="${escapeHtml(job.id)}">Claim This Gig</button>`
                : `<a href="signin.html" class="btn btn-outline-primary btn-sm w-100 fw-bold"><i class="bi bi-box-arrow-in-right me-1"></i>Sign in to claim</a>`;

        if (!externalUrl && job.status === "pending") {
            badgeStatus = `<span class="badge bg-warning text-dark">Claimed • In Progress</span>`;

            if (currentUserEmail && job.accepted_by === currentUserEmail) {
                primaryActionBtn = `<button class="btn btn-outline-secondary btn-sm w-100 fw-bold" disabled><i class="bi bi-clock-history me-1"></i>You are assigned</button>`;
            } else if (currentUserEmail) {
                const backupList = job.backup_offers || [];
                if (backupList.includes(currentUserEmail)) {
                    primaryActionBtn = `<button class="btn btn-secondary btn-sm w-100 fw-bold" disabled><i class="bi bi-check2-all me-1"></i>In Backup Queue</button>`;
                } else {
                    primaryActionBtn = `<button class="btn btn-dark btn-sm w-100 fw-bold action-backup-btn" data-job-id="${escapeHtml(job.id)}">Join Backup Line</button>`;
                }
            } else {
                primaryActionBtn = `<a href="signin.html" class="btn btn-outline-primary btn-sm w-100 fw-bold"><i class="bi bi-box-arrow-in-right me-1"></i>Sign in to claim</a>`;
            }
        }

        if (!externalUrl && currentUserEmail && job.posted_by === currentUserEmail) {
            primaryActionBtn = `<a href="profile.html" class="btn btn-outline-primary btn-sm w-100 fw-bold"><i class="bi bi-gear-fill me-1"></i>Manage My Post</a>`;
        }

        const location = job.region ? job.region.toLowerCase().replace(/[^a-z0-9]/g, "-") : "general";
        return `
            <div class="col-md-6 col-lg-4" data-location="${escapeHtml(location)}">
                <div class="card h-100 shadow-sm job-card rounded-3 bg-white border-top border-4 border-primary">
                    <div class="card-body d-flex flex-column p-4">
                        <div class="d-flex justify-content-between align-items-start mb-2">
                            <h5 class="card-title fw-bold text-dark mb-0">${escapeHtml(job.title)}</h5>
                            <span class="fs-5 fw-bold text-success">$${Number(job.payout).toFixed(2)}</span>
                        </div>
                        <div>
                            ${regionBadge}
                            ${categoryBadge}
                        </div>
                        <div class="mb-3">${badgeStatus}</div>
                        <p class="card-text text-muted small flex-grow-1 mb-4" style="white-space: pre-line;">${escapeHtml(job.description)}</p>
                        <hr class="text-muted my-2">
                        <div class="small text-muted mb-3"><i class="bi bi-person-circle me-1"></i> Posted by: <span class="fw-semibold">${escapeHtml(getUsername(job.posted_by))}</span></div>
                        <div class="mt-auto">${primaryActionBtn}</div>
                    </div>
                </div>
            </div>`;
    }).join("");

    attachCardEventListeners(jobs);
}

function attachCardEventListeners(jobs) {
    document.querySelectorAll(".action-external-btn").forEach(btn => {
        btn.addEventListener("click", (e) => {
            e.preventDefault();
            const url = e.currentTarget.getAttribute("data-external-url");
            if (!url) return;

            const link = document.getElementById("externalModalLink");
            const modal = document.getElementById("externalModal");
            link.href = url;
            modal.style.display = "flex";
        });
    });

    document.querySelectorAll(".action-claim-btn").forEach(btn => {
        btn.addEventListener("click", async (e) => {
            e.preventDefault();

            if (!activeUser) {
                window.location.href = "index.html";
                return;
            }

            const jobId = e.currentTarget.getAttribute("data-job-id");
            const gig = jobs.find(job => String(job.id) === String(jobId));

            if (gig) {
                handleClaimClick(gig);
            }
        });
    });

    document.querySelectorAll(".action-backup-btn").forEach(btn => {
        btn.addEventListener("click", async (e) => {
            const jobId = e.target.getAttribute("data-job-id");
            e.target.disabled = true;

            const { data: targetJob } = await supabase.from("jobs").select("backup_offers").eq("id", jobId).single();
            const updatedQueue = targetJob?.backup_offers || [];

            if (!updatedQueue.includes(activeUser.email)) {
                updatedQueue.push(activeUser.email);
            }

            const { error } = await supabase
                .from("jobs")
                .update({ backup_offers: updatedQueue })
                .eq("id", jobId);

            if (error) alert("Could not register backup: " + error.message);
            fetchMarketplaceGigs();
        });
    });
}

document.getElementById("post-job-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById("submit-job-btn");

    if (!activeUser) {
        alert("Please sign in before posting a request.");
        submitBtn.disabled = false;
        submitBtn.textContent = "Publish to Board";
        return;
    }

    const title = document.getElementById("job-title").value.trim();
    const region = document.getElementById("job-region").value;
    const category = document.getElementById("job-category").value;
    const desc = document.getElementById("job-desc").value.trim();
    const payout = document.getElementById("job-payout").value;

    submitBtn.disabled = true;
    submitBtn.textContent = "Publishing...";

    const { error } = await supabase
        .from("jobs")
        .insert({
            title: title,
            region: region,
            category: category,
            description: desc,
            payout: parseFloat(payout),
            posted_by: activeUser.email,
            status: "open",
            backup_offers: []
        });

    submitBtn.disabled = false;
    submitBtn.textContent = "Publish to Board";

    if (error) {
        alert("Error writing post: " + error.message);
    } else {
        document.getElementById("post-job-form").reset();
        const modalEl = document.getElementById("postJobModal");
        const modalInstance = bootstrap.Modal.getInstance(modalEl);
        modalInstance.hide();
        fetchMarketplaceGigs();
    }
});

function escapeHtml(value) {
    if (value == null) return "";
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function getExternalListingUrl(gig) {
    const match = gig.description && gig.description.match(/(?:Original listing:\s*)?(https?:\/\/[^\s<>"')]+)/i);
    const rawUrl = gig.external_url || (match ? match[1] : null);
    if (!rawUrl) return null;

    try {
        const parsedUrl = new URL(rawUrl.replace(/[.,;!?]+$/, ""));
        const hostname = parsedUrl.hostname.toLowerCase();
        const isMorninglightDomain = hostname === "morninglightsolutions.com"
            || hostname.endsWith(".morninglightsolutions.com");

        if (
            (parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:") &&
            !isMorninglightDomain
        ) {
            return parsedUrl.href;
        }
    } catch {
        return null;
    }
    return null;
}

function handleClaimClick(gig) {
    const safeExternalUrl = getExternalListingUrl(gig);
    if (safeExternalUrl) {
        const link = document.getElementById("externalModalLink");
        const modal = document.getElementById("externalModal");

        link.href = safeExternalUrl;
        modal.style.display = "flex";
        return;
    }

    claimGigInDatabase(gig.id);
}

async function claimGigInDatabase(gigId) {
    const button = [...document.querySelectorAll(".action-claim-btn")]
        .find(btn => btn.dataset.jobId === String(gigId));
    if (button) button.disabled = true;

    const { data, error } = await supabase
        .from("jobs")
        .update({ status: "pending", accepted_by: activeUser.email })
        .eq("id", gigId)
        .eq("status", "open")
        .select();

    if (error) {
        alert("Could not claim job: " + error.message);
    } else if (!data || data.length === 0) {
        alert("Sorry! This gig was just claimed by someone else.");
    }

    fetchMarketplaceGigs();
}

async function initApp() {
    const { data: { session } } = await supabase.auth.getSession();

    activeUser = session?.user || null;
    if (activeUser) {
        initChat();
    }
    refreshAuthControls();
    fetchMarketplaceGigs();
}

const chatWindow = document.getElementById("chat-window");
const chatMessagesBox = document.getElementById("chat-messages-box");
const chatInput = document.getElementById("chat-input");

document.getElementById("chat-toggle-btn").addEventListener("click", () => chatWindow.classList.toggle("d-none"));
document.getElementById("chat-close-btn").addEventListener("click", () => chatWindow.classList.add("d-none"));

async function initChat() {
    const { data: history } = await supabase
        .from("messages")
        .select("*")
        .order("created_at", { ascending: true })
        .limit(50);

    if (history) {
        chatMessagesBox.innerHTML = history.map(msg => renderMessageHtml(msg)).join("");
        scrollToBottom();
    }

    supabase
        .channel("schema-db-changes")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, payload => {
            chatMessagesBox.innerHTML += renderMessageHtml(payload.new);
            scrollToBottom();
        })
        .subscribe();
}

function renderMessageHtml(msg) {
    const isMe = msg.sender_email === activeUser.email;
    const alignClass = isMe ? "text-end" : "text-start";
    const bgClass = isMe ? "bg-primary text-white" : "bg-white text-dark border";

    return `
        <div class="${alignClass} mb-2">
            <small class="text-muted d-block" style="font-size: 10px;">${escapeHtml(msg.sender_email)}</small>
            <div class="d-inline-block p-2 rounded-3 small max-w-75 shadow-sm ${bgClass}" style="word-break: break-word;">
                ${escapeHtml(msg.message_text)}
            </div>
        </div>`;
}

document.getElementById("chat-send-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    if (!activeUser) {
        alert("Please sign in to join the chat.");
        chatInput.value = "";
        return;
    }
    chatInput.value = "";

    await supabase.from("messages").insert({
        sender_email: activeUser.email,
        message_text: text
    });
});

function scrollToBottom() {
    chatMessagesBox.scrollTop = chatMessagesBox.scrollHeight;
}

window.onload = () => {
    initApp();
    document.getElementById("logout-btn").addEventListener("click", async () => {
        await supabase.auth.signOut();
        window.location.href = "index.html";
    });
};