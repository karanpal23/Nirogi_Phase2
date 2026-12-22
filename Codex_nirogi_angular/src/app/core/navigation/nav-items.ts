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
    roles: ['SUPERADMIN', 'DOCTOR', 'NODAL_OFFICER'],
  },
  {
    label: 'Edit Screening',
    route: '/screening-data',
    icon: 'edit',
    roles: ['SUPERADMIN'],
  },
  {
    label: 'Lab Tests by Refid',
    route: '/lab',
    icon: 'flask',
    roles: ['SUPERADMIN', 'DOCTOR', 'NODAL_OFFICER'],
  },
  {
    label: 'Reports',
    route: '/reports',
    icon: 'chart',
    roles: ['SUPERADMIN', 'DOCTOR', 'NODAL_OFFICER'],
  },
  {
    label: 'Users',
    route: '/users',
    icon: 'users',
    roles: ['SUPERADMIN'],
  },
  {
    label: 'Facilities',
    route: '/facilities',
    icon: 'building',
    roles: ['SUPERADMIN', 'NODAL_OFFICER'],
  },
  {
    label: 'Master Data',
    route: '/master-data',
    icon: 'database',
    roles: ['SUPERADMIN', 'NODAL_OFFICER'],
  },
  {
    label: 'Success Stories',
    route: '/success-stories',
    icon: 'star',
    roles: ['SUPERADMIN', 'NODAL_OFFICER'],
  },
];
