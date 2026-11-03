export function getUsername(email) {
    if (!email) return 'Member';
    return email.split('@')[0];
}