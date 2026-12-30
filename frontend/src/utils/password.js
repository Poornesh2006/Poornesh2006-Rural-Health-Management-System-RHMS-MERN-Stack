/** Same rule as the server: 8+ characters, one capital letter, one number. */
export const STRONG_PASSWORD = /^(?=.*[A-Z])(?=.*\d).{8,72}$/;
