import axios from 'axios'

// Relative URLs: the browser calls the web origin, and the /api proxy route forwards them.
export const apiClient = axios.create({ timeout: 15_000 })
