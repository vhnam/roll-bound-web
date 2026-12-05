import { IconLayoutSidebar } from '@tabler/icons-react'

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from '#/shared/components/ui/breadcrumb'
import { Button } from '#/shared/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '#/shared/components/ui/tooltip'

type AppTopBarProps = {
  collapsed: boolean
  onToggle: () => void
  pageName?: string
}

export function AppTopBar({ collapsed, onToggle, pageName }: AppTopBarProps) {
  const label = collapsed ? 'Expand sidebar' : 'Collapse sidebar'

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b bg-background px-4">
      <Tooltip>
        <TooltipTrigger
          render={
            <Button variant="ghost" size="icon-sm" aria-label={label} onClick={onToggle}>
              <IconLayoutSidebar aria-hidden="true" />
            </Button>
          }
        />
        <TooltipContent side="bottom">{label}</TooltipContent>
      </Tooltip>
      {pageName ? (
        <Breadcrumb className="min-w-0">
          <BreadcrumbList className="flex-nowrap">
            <BreadcrumbItem className="min-w-0">
              <BreadcrumbPage className="truncate">{pageName}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      ) : null}
    </header>
  )
}
