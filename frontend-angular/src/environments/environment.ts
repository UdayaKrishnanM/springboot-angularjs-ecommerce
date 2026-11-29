export const environment = {
  // Spring Boot API. CORS for http://localhost:* is already enabled in SecurityConfig.
  apiBase: 'http://localhost:8080',
  // Refresh the access token this many seconds before it expires (access token lives 15 min).
  refreshSkewSeconds: 30,
  sizes: ['S', 'M', 'L', 'XL', 'XXL'],
};
