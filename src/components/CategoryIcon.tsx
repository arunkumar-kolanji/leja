import {
  BookOpen, Briefcase, Hand, Hash, Landmark, MessageCircle, Palette, PawPrint, PenLine, ShoppingBag, Soup, Sparkles, TrainFront, Type, Users, Zap,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  Type, PenLine, Landmark, Hand, Hash, Palette, PawPrint, Soup, Users, MessageCircle, Zap, Sparkles, TrainFront, ShoppingBag, Briefcase,
};

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? BookOpen;
  return <Icon className={className} />;
}
