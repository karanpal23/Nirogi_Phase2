import { NavItem } from '../models/nirogi.models';

export const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    route: '/dashboard',
    icon: 'home',
    roles: ['SUPERADMIN', 'ADMIN', 'DOCTOR', 'NODAL_OFFICER'],
  },
  {
    label: 'Search PPP',
    route: '/beneficiaries',
    icon: 'search',
    roles: ['SUPERADMIN', 'ADMIN', 'DOCTOR', 'NODAL_OFFICER'],
  },
  {
    label: 'Edit Screening',
    route: '/screening-data',
    icon: 'edit',
    roles: ['SUPERADMIN', 'NODAL_OFFICER'],
  },
  {
    label: 'Lab Result Entry (by Reference ID)',
    route: '/lab',
    icon: 'flask',
    roles: ['DOCTOR', 'SUPERADMIN', 'ADMIN', 'NODAL_OFFICER'],
  },
  {
    label: 'Reports',
    route: '/reports',
    icon: 'chart',
    roles: ['SUPERADMIN', 'ADMIN', 'DOCTOR', 'NODAL_OFFICER'],
  },
  {
    label: 'Users',
    route: '/users',
    icon: 'users',
    roles: ['SUPERADMIN', 'ADMIN'],
  },
  {
    label: 'Facilities',
    route: '/facilities',
    icon: 'building',
    roles: ['SUPERADMIN', 'ADMIN'],
  },
  {
    label: 'Master Data',
    route: '/master-data',
    icon: 'database',
    roles: ['SUPERADMIN', 'ADMIN'],
  },
];
