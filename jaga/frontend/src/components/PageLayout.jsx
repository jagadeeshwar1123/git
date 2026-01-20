import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import BottomNav from './BottomNav';

const PageLayout = ({ children, title, showBack = false, actions = null, showNav = true }) => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-200">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {showBack && (
              <button
                data-testid="back-button"
                onClick={() => navigate(-1)}
                className="p-1 hover:bg-gray-100 rounded-full transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <h1 className="text-xl font-bold text-gray-900">{title}</h1>
          </div>
          {actions && <div>{actions}</div>}
        </div>
      </header>

      {/* Content */}
      <main className="max-w-lg mx-auto">{children}</main>

      {/* Bottom Navigation */}
      {showNav && <BottomNav />}
    </div>
  );
};

export default PageLayout;