// "Continue as guest" is remembered in a small cookie that ends when the browser is closed,
// so the server can tell a guest from a visitor who just arrived (who is sent to the sign-in page).
export const GUEST_COOKIE = 'gth_guest';

export const setGuestCookie = () => { document.cookie = `${GUEST_COOKIE}=1; path=/; SameSite=Lax`; };
export const clearGuestCookie = () => { document.cookie = `${GUEST_COOKIE}=; path=/; max-age=0; SameSite=Lax`; };
