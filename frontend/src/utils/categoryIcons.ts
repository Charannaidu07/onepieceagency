import {
  Bug,
  Camera,
  Compass,
  HeartHandshake,
  PartyPopper,
  Plane,
  Sparkles,
  Truck,
  UtensilsCrossed,
  Wind,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  'tickets-booking': Plane,
  'tours-and-travels': Compass,
  'event-management': PartyPopper,
  logistics: Truck,
  'pest-control': Bug,
  'home-cleaning': Sparkles,
  'home-repairs': Wrench,
  'appliance-services': Wind,
  'beauty-services': HeartHandshake,
  photography: Camera,
  catering: UtensilsCrossed,
};

export function getCategoryIcon(slug?: string): LucideIcon {
  if (!slug) return Sparkles;
  return ICON_MAP[slug] || Sparkles;
}
