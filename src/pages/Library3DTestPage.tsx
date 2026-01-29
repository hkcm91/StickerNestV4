/**
 * 3D Library Test Page
 * View your book collection in 3D space with different layout options
 */

import React, { useState } from 'react';
import Library3DView from '../components/Library3DView';
import { BookCollectionService, type BookCollection } from '../services/BookCollectionService';

type LayoutType = 'shelf' | 'grid' | 'floating';

export const Library3DTestPage: React.FC = () => {
  const [layout, setLayout] = useState<LayoutType>('shelf');
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null);
  const [collections, setCollections] = useState<BookCollection[]>([]);
  const [showHelp, setShowHelp] = useState(true);

  // Load collections on mount
  React.useEffect(() => {
    loadCollections();
  }, []);

  const loadCollections = async () => {
    try {
      const data = await BookCollectionService.getCollections();
      setCollections(data);
    } catch (err) {
      console.error('[Library3DTest] Failed to load collections:', err);
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-900">
      {/* Header */}
      <div className="bg-gray-800 border-b border-gray-700 p-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white mb-1">📚 3D Library View</h1>
            <p className="text-sm text-gray-400">
              Your books displayed in immersive 3D space
            </p>
          </div>

          <button
            onClick={() => setShowHelp(!showHelp)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm"
          >
            {showHelp ? 'Hide' : 'Show'} Help
          </button>
        </div>
      </div>

      {/* Help Banner */}
      {showHelp && (
        <div className="bg-blue-900/30 border-b border-blue-700/50 p-3">
          <div className="max-w-7xl mx-auto text-white text-sm">
            <div className="flex items-start gap-3">
              <span className="text-xl">💡</span>
              <div>
                <p className="font-semibold mb-1">How to Use:</p>
                <ul className="space-y-1 text-xs text-gray-300">
                  <li>🖱️ <strong>Drag</strong> to rotate the view</li>
                  <li>🔍 <strong>Scroll</strong> to zoom in/out</li>
                  <li>👆 <strong>Click</strong> on a book to see details</li>
                  <li>🎨 <strong>Switch layouts</strong> to see different arrangements</li>
                  <li>📚 <strong>Filter by collection</strong> to view specific shelves</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="bg-gray-800 border-b border-gray-700 p-3">
        <div className="max-w-7xl mx-auto flex items-center gap-4">
          {/* Layout Selector */}
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-300">Layout:</label>
            <div className="flex gap-1">
              <button
                onClick={() => setLayout('shelf')}
                className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                  layout === 'shelf'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                }`}
              >
                📚 Shelves
              </button>
              <button
                onClick={() => setLayout('grid')}
                className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                  layout === 'grid'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                }`}
              >
                ⊞ Grid
              </button>
              <button
                onClick={() => setLayout('floating')}
                className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                  layout === 'floating'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                }`}
              >
                ✨ Floating
              </button>
            </div>
          </div>

          {/* Collection Filter */}
          <div className="flex items-center gap-2 flex-1">
            <label className="text-sm font-medium text-gray-300">Collection:</label>
            <select
              value={selectedCollection || 'all'}
              onChange={(e) => setSelectedCollection(e.target.value === 'all' ? null : e.target.value)}
              className="flex-1 max-w-xs px-3 py-1.5 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Books</option>
              {collections.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.icon} {col.name}
                </option>
              ))}
            </select>
          </div>

          {/* Quick Actions */}
          <div className="flex gap-2">
            <a
              href="/library"
              className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-white rounded text-sm transition-colors"
            >
              Manage Books
            </a>
            <a
              href="/dev/book3d"
              className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-white rounded text-sm transition-colors"
            >
              Book3D Demo
            </a>
          </div>
        </div>
      </div>

      {/* 3D View */}
      <div className="flex-1 relative">
        <Library3DView
          key={`${layout}-${selectedCollection}`}
          layout={layout}
          collectionId={selectedCollection || undefined}
        />
      </div>

      {/* Footer Info */}
      <div className="bg-gray-800 border-t border-gray-700 px-4 py-2">
        <div className="max-w-7xl mx-auto flex items-center justify-between text-xs text-gray-400">
          <div>
            {layout === 'shelf' && '📚 Books arranged on shelves'}
            {layout === 'grid' && '⊞ Books in a grid layout'}
            {layout === 'floating' && '✨ Books floating in space'}
          </div>
          <div>
            💡 Tip: Add books through the <a href="/library" className="text-blue-400 hover:underline">Library Manager</a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Library3DTestPage;
