import { Sidebar, SidebarContent, SidebarHeader } from '#/shared/components/ui/sidebar'

export function AppSidebar() {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-14 justify-center border-b group-data-[collapsible=icon]:items-center">
        <span className="sr-only">Roll Bound</span>
        <span
          aria-hidden="true"
          className="px-2 text-sm font-semibold group-data-[collapsible=icon]:hidden"
        >
          Roll Bound
        </span>
        <span
          aria-hidden="true"
          className="hidden text-sm font-semibold group-data-[collapsible=icon]:block"
        >
          RB
        </span>
      </SidebarHeader>
      <SidebarContent />
    </Sidebar>
  )
}
