import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Smartphone, 
  Tablet, 
  Monitor, 
  ChevronLeft,
  ChevronRight,
  Home,
  BookOpen,
  Award,
  User,
  Settings,
  Menu
} from 'lucide-react';

interface MobileNavigationProps {
  currentPath?: string;
  onNavigate?: (path: string) => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  path: string;
  badge?: number;
}

export const MobileNavigation: React.FC<MobileNavigationProps> = ({
  currentPath = '/',
  onNavigate
}) => {
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [screenSize, setScreenSize] = useState({ width: 0, height: 0 });
  const [activeTab, setActiveTab] = useState('');
  const [showMenu, setShowMenu] = useState(false);

  const navItems: NavItem[] = [
    {
      id: 'home',
      label: 'Home',
      icon: Home,
      path: '/'
    },
    {
      id: 'courses',
      label: 'Courses',
      icon: BookOpen,
      path: '/courses',
      badge: 3 // Example: 3 active courses
    },
    {
      id: 'achievements',
      label: 'Achievements',
      icon: Award,
      path: '/achievements',
      badge: 1 // Example: 1 new achievement
    },
    {
      id: 'profile',
      label: 'Profile',
      icon: User,
      path: '/profile'
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      path: '/settings'
    }
  ];

  useEffect(() => {
    const updateScreenSize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      
      setScreenSize({ width, height });
      setIsMobile(width <= 768);
      setIsTablet(width > 768 && width <= 1024);
    };

    updateScreenSize();
    window.addEventListener('resize', updateScreenSize);

    // Set active tab based on current path
    const activeItem = navItems.find(item => item.path === currentPath);
    if (activeItem) {
      setActiveTab(activeItem.id);
    }

    return () => window.removeEventListener('resize', updateScreenSize);
  }, [currentPath]);

  const handleNavClick = (item: NavItem) => {
    setActiveTab(item.id);
    setShowMenu(false);
    onNavigate?.(item.path);
  };

  const handleSwipe = (direction: 'left' | 'right') => {
    const currentIndex = navItems.findIndex(item => item.id === activeTab);
    
    if (direction === 'left' && currentIndex < navItems.length - 1) {
      handleNavClick(navItems[currentIndex + 1]);
    } else if (direction === 'right' && currentIndex > 0) {
      handleNavClick(navItems[currentIndex - 1]);
    }
  };

  // Touch gesture handling
  let touchStartX = 0;
  let touchEndX = 0;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX = e.currentTargetTouches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    touchEndX = e.changedTouches[0].clientX;
    handleSwipeGesture();
  };

  const handleSwipeGesture = () => {
    const swipeThreshold = 50;
    const diff = touchStartX - touchEndX;
    
    if (Math.abs(diff) > swipeThreshold) {
      if (diff > 0) {
        handleSwipe('left');
      } else {
        handleSwipe('right');
      }
    }
  };

  // Don't render on desktop
  if (!isMobile && !isTablet) {
    return null;
  }

  return (
    <>
      {/* Mobile Navigation Bar */}
      {(isMobile || isTablet) && (
        <motion.div
          initial={{ y: 100 }}
          animate={{ y: 0 }}
          className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-40"
        >
          {/* Swipe indicator for mobile */}
          {isMobile && (
            <div
              className="h-1 bg-gray-200 cursor-pointer"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <div className="h-full w-12 bg-gray-400 rounded-full mx-auto transition-transform duration-200" />
            </div>
          )}

          {/* Navigation Items */}
          <div className="flex items-center justify-around py-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.id === activeTab;
              
              return (
                <motion.button
                  key={item.id}
                  onClick={() => handleNavClick(item)}
                  className={`relative flex flex-col items-center justify-center p-2 rounded-lg transition-colors ${
                    isActive
                      ? 'text-blue-600 bg-blue-50'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                  whileTap={{ scale: 0.95 }}
                >
                  <div className="relative">
                    <Icon className="w-5 h-5" />
                    {item.badge && item.badge > 0 && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center"
                      >
                        {item.badge > 9 ? '9+' : item.badge}
                      </motion.div>
                    )}
                  </div>
                  <span className={`text-xs mt-1 ${
                    isActive ? 'font-medium' : 'font-normal'
                  }`}>
                    {item.label}
                  </span>
                </motion.button>
              );
            })}
          </div>

          {/* Quick Actions */}
          {isMobile && (
            <div className="flex items-center justify-center py-2 border-t border-gray-100">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="flex items-center space-x-2 px-4 py-1 text-xs text-gray-600 hover:text-gray-900 transition-colors"
              >
                <Menu className="w-4 h-4" />
                <span>Quick Actions</span>
              </button>
            </div>
          )}
        </motion.div>
      )}

      {/* Quick Actions Menu */}
      {showMenu && isMobile && (
        <motion.div
          initial={{ opacity: 0, y: 100 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 100 }}
          className="fixed bottom-20 left-4 right-4 bg-white rounded-2xl shadow-xl border border-gray-200 p-4 z-50"
        >
          <h3 className="text-sm font-semibold text-gray-900 mb-3">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-2">
            <button className="flex flex-col items-center p-3 rounded-lg hover:bg-gray-50 transition-colors">
              <BookOpen className="w-5 h-5 text-blue-600 mb-1" />
              <span className="text-xs text-gray-700">Browse Courses</span>
            </button>
            <button className="flex flex-col items-center p-3 rounded-lg hover:bg-gray-50 transition-colors">
              <Award className="w-5 h-5 text-green-600 mb-1" />
              <span className="text-xs text-gray-700">My Progress</span>
            </button>
            <button className="flex flex-col items-center p-3 rounded-lg hover:bg-gray-50 transition-colors">
              <User className="w-5 h-5 text-purple-600 mb-1" />
              <span className="text-xs text-gray-700">Profile</span>
            </button>
            <button className="flex flex-col items-center p-3 rounded-lg hover:bg-gray-50 transition-colors">
              <Settings className="w-5 h-5 text-gray-600 mb-1" />
              <span className="text-xs text-gray-700">Settings</span>
            </button>
          </div>
        </motion.div>
      )}

      {/* Tablet Navigation - Horizontal Scroll */}
      {isTablet && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-40">
          <div className="flex items-center justify-center py-2">
            <button
              onClick={() => handleSwipe('right')}
              className="p-2 text-gray-600 hover:text-gray-900 transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            
            <div className="flex-1 flex items-center justify-center space-x-4 px-4">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = item.id === activeTab;
                
                return (
                  <motion.button
                    key={item.id}
                    onClick={() => handleNavClick(item)}
                    className={`relative flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors ${
                      isActive
                        ? 'text-blue-600 bg-blue-50'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                    }`}
                    whileTap={{ scale: 0.95 }}
                  >
                    <Icon className="w-5 h-5" />
                    <span className={`text-sm ${
                      isActive ? 'font-medium' : 'font-normal'
                    }`}>
                      {item.label}
                    </span>
                    {item.badge && item.badge > 0 && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center"
                      >
                        {item.badge > 9 ? '9+' : item.badge}
                      </motion.div>
                    )}
                  </motion.button>
                );
              })}
            </div>
            
            <button
              onClick={() => handleSwipe('left')}
              className="p-2 text-gray-600 hover:text-gray-900 transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Screen Size Indicator (for development) */}
      {process.env.NODE_ENV === 'development' && (
        <div className="fixed top-4 right-4 bg-black bg-opacity-50 text-white p-2 rounded-lg text-xs z-50">
          <div className="flex items-center space-x-2">
            {isMobile ? (
              <Smartphone className="w-4 h-4" />
            ) : isTablet ? (
              <Tablet className="w-4 h-4" />
            ) : (
              <Monitor className="w-4 h-4" />
            )}
            <span>
              {screenSize.width}x{screenSize.height}
            </span>
          </div>
        </div>
      )}
    </>
  );
};
