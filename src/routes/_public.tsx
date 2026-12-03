import { Outlet, createFileRoute } from '@tanstack/react-router'

// Public pages: server-rendered, and no session request on the server.
export const Route = createFileRoute('/_public')({ component: Outlet })
