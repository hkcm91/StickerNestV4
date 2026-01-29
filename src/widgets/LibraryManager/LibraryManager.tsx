/**
 * Library Manager Widget
 * Manages personal book collections with full CRUD operations
 */

import React, { useState, useEffect } from 'react';
import { BookCollectionService, type Book, type BookCollection } from '../../services/BookCollectionService';
import { BookSearchModal } from '../../components/BookSearchModal';

interface LibraryManagerProps {
  initialView?: 'grid' | 'list' | 'collections';
  initialCollection?: string;
}

export const LibraryManager: React.FC<LibraryManagerProps> = ({
  initialView = 'grid',
  initialCollection,
}) => {
  const [books, setBooks] = useState<Book[]>([]);
  const [collections, setCollections] = useState<BookCollection[]>([]);
  const [view, setView] = useState(initialView);
  const [selectedCollection, setSelectedCollection] = useState<string | null>(initialCollection || null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);

  // Load data
  useEffect(() => {
    loadData();
  }, [selectedCollection]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [booksData, collectionsData] = await Promise.all([
        selectedCollection
          ? BookCollectionService.getBooksByCollection(selectedCollection)
          : BookCollectionService.getBooks(),
        BookCollectionService.getCollections(),
      ]);

      setBooks(booksData);
      setCollections(collectionsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load library data');
      console.error('[LibraryManager] Error loading data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (!query.trim()) {
      loadData();
      return;
    }

    try {
      const results = await BookCollectionService.searchBooks(query);
      setBooks(results);
    } catch (err) {
      console.error('[LibraryManager] Search error:', err);
    }
  };

  const handleAddBook = async (bookData: Partial<Book>) => {
    try {
      await BookCollectionService.createBook(bookData);
      setShowAddForm(false);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add book');
    }
  };

  const handleDeleteBook = async (id: string) => {
    if (!confirm('Are you sure you want to delete this book?')) return;

    try {
      await BookCollectionService.deleteBook(id);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete book');
    }
  };

  const handleToggleFavorite = async (id: string) => {
    try {
      await BookCollectionService.toggleFavorite(id);
      loadData();
    } catch (err) {
      console.error('[LibraryManager] Toggle favorite error:', err);
    }
  };

  const filteredBooks = searchQuery
    ? books
    : books;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-900 text-white">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p>Loading library...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full bg-gray-900 text-white flex flex-col">
      {/* Header */}
      <div className="bg-gray-800 border-b border-gray-700 p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-bold">📚 My Library</h2>
          <div className="flex gap-2">
            <button
              onClick={() => setShowSearchModal(true)}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg text-sm font-medium transition-colors"
            >
              🔍 Search Books
            </button>
            <button
              onClick={() => setShowAddForm(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium transition-colors"
            >
              + Add Book
            </button>
          </div>
        </div>

        {/* Search */}
        <input
          type="text"
          placeholder="Search books..."
          value={searchQuery}
          onChange={(e) => handleSearch(e.target.value)}
          className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        {/* View Selector & Collections */}
        <div className="flex items-center gap-2 mt-3">
          <select
            value={view}
            onChange={(e) => setView(e.target.value as any)}
            className="px-3 py-1.5 bg-gray-700 border border-gray-600 rounded text-sm"
          >
            <option value="grid">Grid</option>
            <option value="list">List</option>
            <option value="collections">Collections</option>
          </select>

          <select
            value={selectedCollection || 'all'}
            onChange={(e) => setSelectedCollection(e.target.value === 'all' ? null : e.target.value)}
            className="px-3 py-1.5 bg-gray-700 border border-gray-600 rounded text-sm flex-1"
          >
            <option value="all">All Books</option>
            {collections.map((col) => (
              <option key={col.id} value={col.id}>
                {col.icon} {col.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-900/50 border border-red-500 text-red-200 px-4 py-2 m-4 rounded">
          {error}
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-auto p-4">
        {filteredBooks.length === 0 ? (
          <div className="text-center text-gray-400 mt-20">
            <p className="text-6xl mb-4">📖</p>
            <p className="text-lg">No books found</p>
            <p className="text-sm mt-2">Add your first book to get started!</p>
          </div>
        ) : view === 'grid' ? (
          <BookGrid
            books={filteredBooks}
            onDelete={handleDeleteBook}
            onToggleFavorite={handleToggleFavorite}
          />
        ) : view === 'list' ? (
          <BookList
            books={filteredBooks}
            onDelete={handleDeleteBook}
            onToggleFavorite={handleToggleFavorite}
          />
        ) : (
          <CollectionsView collections={collections} />
        )}
      </div>

      {/* Add Book Modal */}
      {showAddForm && (
        <AddBookModal
          onAdd={handleAddBook}
          onClose={() => setShowAddForm(false)}
        />
      )}

      {/* Search Books Modal */}
      {showSearchModal && (
        <BookSearchModal
          onClose={() => setShowSearchModal(false)}
          onBookAdded={loadData}
        />
      )}
    </div>
  );
};

// ============================================================================
// Book Grid View
// ============================================================================

interface BookGridProps {
  books: Book[];
  onDelete: (id: string) => void;
  onToggleFavorite: (id: string) => void;
}

const BookGrid: React.FC<BookGridProps> = ({ books, onDelete, onToggleFavorite }) => {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
      {books.map((book) => (
        <div
          key={book.id}
          className="bg-gray-800 rounded-lg overflow-hidden border border-gray-700 hover:border-blue-500 transition-colors group"
        >
          {/* Cover */}
          <div className="aspect-[2/3] bg-gray-700 relative">
            {book.cover_url ? (
              <img
                src={book.cover_url}
                alt={book.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-gray-500 text-4xl">
                📕
              </div>
            )}

            {/* Favorite Badge */}
            {book.favorite && (
              <div className="absolute top-2 right-2 bg-yellow-500 text-white rounded-full p-1">
                ⭐
              </div>
            )}

            {/* Hover Actions */}
            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
              <button
                onClick={() => onToggleFavorite(book.id)}
                className="p-2 bg-yellow-600 hover:bg-yellow-700 rounded-lg"
                title="Toggle Favorite"
              >
                {book.favorite ? '⭐' : '☆'}
              </button>
              <button
                onClick={() => onDelete(book.id)}
                className="p-2 bg-red-600 hover:bg-red-700 rounded-lg"
                title="Delete"
              >
                🗑️
              </button>
            </div>
          </div>

          {/* Info */}
          <div className="p-3">
            <h3 className="font-semibold text-sm line-clamp-2 mb-1">{book.title}</h3>
            {book.author && (
              <p className="text-xs text-gray-400 line-clamp-1">{book.author}</p>
            )}
            {book.rating && (
              <div className="mt-1 text-xs">
                {'★'.repeat(Math.floor(book.rating))}
                {'☆'.repeat(5 - Math.floor(book.rating))}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

// ============================================================================
// Book List View
// ============================================================================

interface BookListProps {
  books: Book[];
  onDelete: (id: string) => void;
  onToggleFavorite: (id: string) => void;
}

const BookList: React.FC<BookListProps> = ({ books, onDelete, onToggleFavorite }) => {
  return (
    <div className="space-y-2">
      {books.map((book) => (
        <div
          key={book.id}
          className="bg-gray-800 rounded-lg p-4 border border-gray-700 hover:border-blue-500 transition-colors flex items-center gap-4"
        >
          {/* Cover Thumbnail */}
          <div className="w-16 h-24 bg-gray-700 rounded flex-shrink-0">
            {book.cover_url ? (
              <img src={book.cover_url} alt={book.title} className="w-full h-full object-cover rounded" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-gray-500">
                📕
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start gap-2">
              <h3 className="font-semibold flex-1">{book.title}</h3>
              {book.favorite && <span className="text-yellow-500">⭐</span>}
            </div>
            {book.author && <p className="text-sm text-gray-400">{book.author}</p>}
            {book.genre && <span className="text-xs text-blue-400">{book.genre}</span>}
            {book.summary && (
              <p className="text-xs text-gray-500 mt-1 line-clamp-2">{book.summary}</p>
            )}
            {book.rating && (
              <div className="mt-1 text-sm">
                {'★'.repeat(Math.floor(book.rating))}
                {'☆'.repeat(5 - Math.floor(book.rating))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => onToggleFavorite(book.id)}
              className="p-2 hover:bg-gray-700 rounded"
              title="Toggle Favorite"
            >
              {book.favorite ? '⭐' : '☆'}
            </button>
            <button
              onClick={() => onDelete(book.id)}
              className="p-2 hover:bg-red-900/30 rounded text-red-500"
              title="Delete"
            >
              🗑️
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

// ============================================================================
// Collections View
// ============================================================================

interface CollectionsViewProps {
  collections: BookCollection[];
}

const CollectionsView: React.FC<CollectionsViewProps> = ({ collections }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {collections.map((collection) => (
        <div
          key={collection.id}
          className="bg-gray-800 rounded-lg p-6 border border-gray-700 hover:border-blue-500 transition-colors"
          style={{ borderLeftColor: collection.color || '#3b82f6', borderLeftWidth: '4px' }}
        >
          <div className="text-4xl mb-3">{collection.icon || '📚'}</div>
          <h3 className="text-lg font-bold mb-1">{collection.name}</h3>
          {collection.description && (
            <p className="text-sm text-gray-400">{collection.description}</p>
          )}
        </div>
      ))}
    </div>
  );
};

// ============================================================================
// Add Book Modal
// ============================================================================

interface AddBookModalProps {
  onAdd: (book: Partial<Book>) => void;
  onClose: () => void;
}

const AddBookModal: React.FC<AddBookModalProps> = ({ onAdd, onClose }) => {
  const [formData, setFormData] = useState<Partial<Book>>({
    title: '',
    author: '',
    isbn: '',
    cover_url: '',
    summary: '',
    genre: '',
    page_count: undefined,
    status: 'want_to_read',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title) return;
    onAdd(formData);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-gray-800 rounded-lg max-w-md w-full max-h-[90vh] overflow-auto">
        <div className="p-6">
          <h2 className="text-xl font-bold mb-4">Add New Book</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Title *</label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Author</label>
              <input
                type="text"
                value={formData.author || ''}
                onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Cover Image URL</label>
              <input
                type="url"
                value={formData.cover_url || ''}
                onChange={(e) => setFormData({ ...formData, cover_url: e.target.value })}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Genre</label>
              <input
                type="text"
                value={formData.genre || ''}
                onChange={(e) => setFormData({ ...formData, genre: e.target.value })}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Page Count</label>
              <input
                type="number"
                value={formData.page_count || ''}
                onChange={(e) => setFormData({ ...formData, page_count: parseInt(e.target.value) })}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Summary</label>
              <textarea
                rows={3}
                value={formData.summary || ''}
                onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="want_to_read">Want to Read</option>
                <option value="currently_reading">Currently Reading</option>
                <option value="completed">Completed</option>
                <option value="dnf">Did Not Finish</option>
                <option value="reference">Reference</option>
              </select>
            </div>

            <div className="flex gap-3 pt-4">
              <button
                type="submit"
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded font-medium transition-colors"
              >
                Add Book
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded font-medium transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default LibraryManager;
