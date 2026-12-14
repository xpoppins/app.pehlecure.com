export interface PortalAnnouncement {
  id: string;        // unique id; dismissed once per id in localStorage
  enabled: boolean;  // keep false by default so nothing pops up when no offer/notice is active
  badge: string;     // e.g., "LIMITED OFFER" or "NEW UPDATE"
  title: string;
  message: string;
  ctaLabel?: string;
  ctaRoute?: string; // e.g., "/#/pehle-ai" or "/#/settings"
}

export const ACTIVE_PORTAL_ANNOUNCEMENT: PortalAnnouncement | null = {
  id: 'welcome-none',
  enabled: false,
  badge: '',
  title: '',
  message: '',
};
