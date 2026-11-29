import { Badge } from '@/components/ui';
import type { RouteStatus } from '../types';
import { getRouteStatusLabel, routeStatusClasses } from './routeStatus';

export function RouteStatusBadge({ status }: { status: RouteStatus }) {
  return <Badge className={routeStatusClasses[status]}>{getRouteStatusLabel(status)}</Badge>;
}
