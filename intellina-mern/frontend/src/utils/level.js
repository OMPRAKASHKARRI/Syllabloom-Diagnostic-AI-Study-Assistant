// Mirrors the backend thresholds: weak < 50, medium 50–79, strong >= 80.
export const classify = (p) => (p < 50 ? 'weak' : p >= 80 ? 'strong' : 'medium');
