import { Badge } from '@bs/ui';

/** Shown on the Updates menu item while a newer release is waiting. */
export function UpdateBadge() {
  return (
    <Badge data-testid="update-badge" className="px-1.5 py-0 text-[10px]">
      New
    </Badge>
  );
}
