import '@testing-library/jest-dom/vitest';

// jsdom lacks these browser APIs used by Recharts / layout.
globalThis.ResizeObserver = globalThis.ResizeObserver || class { observe() {} unobserve() {} disconnect() {} };
window.scrollTo = () => {};
