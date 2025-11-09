'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Newspaper, TrendingUp, Users, Bell, BarChart3 } from 'lucide-react';

const navigation = [
  { name: 'Dashboard', href: '/', icon: BarChart3 },
  { name: 'Articles', href: '/articles', icon: Newspaper },
  { name: 'Trends', href: '/trends', icon: TrendingUp },
  { name: 'Entities', href: '/entities', icon: Users },
  { name: 'Alerts', href: '/alerts', icon: Bell },
];

export function Header() {
  const pathname = usePathname();

  return (
    <header className="bg-white border-b border-gray-200">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center space-x-8">
            <Link href="/" className="flex items-center space-x-2">
              <Newspaper className="h-8 w-8 text-blue-600" />
              <span className="text-xl font-bold text-gray-900">
                News Intelligence
              </span>
            </Link>

            <nav className="hidden md:flex space-x-1">
              {navigation.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;

                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={`flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
}
