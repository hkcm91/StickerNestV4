/**
 * Book Search Modal
 * Search Google Books API and import books into your library
 */

import React, { useState } from 'react';
import { GoogleBooksService, type GoogleBook } from '../services/GoogleBooksService';
import { BookCollectionService } from '../services/BookCollectionService';

interface BookSearchModalProps {
  onClose: () => void;
  onBookAdded?: () => void;
}

export const BookSearchModal: React.FC<BookSearchModalProps> = ({ onClose, onBookAdded }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchType, setSearchType] = useState<'general' | 'title' | 'author' | 'isbn'>('general');
  const [results, setResults] = useState<GoogleBook[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    try {
      setLoading(true);
      setError(null);

      let result;
      switch (searchType) {
        case 'title':
          result = await GoogleBooksService.searchByTitle(searchQuery);
          break;
        case 'author':
          result = await GoogleBooksService.searchByAuthor(searchQuery);
          break;
        case 'isbn':
          const book = await GoogleBooksService.searchByISBN(searchQuery);
          result = book ? { items: [book], totalItems: 1 } : { items: [], totalItems: 0 };
          break;
        default:
          result = await GoogleBooksService.searchBooks(searchQuery);
      }

      setResults(result.items);

      if (result.items.length === 0) {
        setError('No books found. Try a different search.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
      console.error('[BookSearch] Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleImportBook = async (googleBook: GoogleBook) => {
    try {
      setImporting(googleBook.id);
      setError(null);

      const bookData = GoogleBooksService.toBookData(googleBook);

      await BookCollectionService.createBook({
        ...bookData,
        status: 'want_to_read',
      });

      // Show success briefly
      setTimeout(() => {
        setImporting(null);
        if (onBookAdded) onBookAdded();
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import book');
      setImporting(null);
      console.error('[BookSearch] Import error:', err);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 overflow-hidden">
      <div className="bg-gray-800 rounded-lg max-w-4xl w-full max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-700">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold text-white">🔍 Search Books</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white text-2xl leading-none"
            >
              ×
            </button>
          </div>

          {/* Search Form */}
          <form onSubmit={handleSearch} className="space-y-3">
            <div className="flex gap-2">
              <select
                value={searchType}
                onChange={(e) => setSearchType(e.target.value as any)}
                className="px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="general">General</option>
                <option value="title">Title</option>
                <option value="author">Author</option>
                <option value="isbn">ISBN</option>
              </select>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  searchType === 'isbn'
                    ? 'Enter ISBN...'
                    : searchType === 'title'
                    ? 'Enter book title...'
                    : searchType === 'author'
                    ? 'Enter author name...'
                    : 'Search for books...'
                }
                className="flex-1 px-4 py-2 bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white rounded font-medium transition-colors"
              >
                {loading ? 'Searching...' : 'Search'}
              </button>
            </div>

            <p className="text-xs text-gray-400">
              💡 Powered by Google Books API. Search by title, author, ISBN, or keywords.
            </p>
          </form>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-auto p-6">
          {error && (
            <div className="bg-red-900/50 border border-red-500 text-red-200 px-4 py-3 rounded mb-4">
              {error}
            </div>
          )}

          {loading ? (
            <div className="text-center text-gray-400 py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
              <p>Searching Google Books...</p>
            </div>
          ) : results.length > 0 ? (
            <div className="space-y-4">
              {results.map((book) => (
                <BookSearchResult
                  key={book.id}
                  book={book}
                  onImport={() => handleImportBook(book)}
                  importing={importing === book.id}
                />
              ))}
            </div>
          ) : (
            <div className="text-center text-gray-400 py-20">
              <p className="text-6xl mb-4">📚</p>
              <p className="text-lg">Search for books to add to your library</p>
              <p className="text-sm mt-2">
                Try searching by title, author, or ISBN
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Book Search Result Component
// ============================================================================

interface BookSearchResultProps {
  book: GoogleBook;
  onImport: () => void;
  importing: boolean;
}

const BookSearchResult: React.FC<BookSearchResultProps> = ({ book, onImport, importing }) => {
  const coverUrl = GoogleBooksService.getBestCoverImage(book);
  const author = GoogleBooksService.getAuthorsString(book);
  const isbn = GoogleBooksService.getISBN(book);
  const genre = GoogleBooksService.getPrimaryCategory(book);

  return (
    <div className="bg-gray-700/50 rounded-lg p-4 flex gap-4 border border-gray-600 hover:border-blue-500 transition-colors">
      {/* Cover */}
      <div className="w-24 h-36 bg-gray-700 rounded flex-shrink-0 overflow-hidden">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={book.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-500 text-3xl">
            📕
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <h3 className="font-bold text-white text-lg mb-1 line-clamp-2">{book.title}</h3>

        {author && (
          <p className="text-sm text-gray-300 mb-2">by {author}</p>
        )}

        {book.description && (
          <p className="text-xs text-gray-400 line-clamp-3 mb-2">{book.description}</p>
        )}

        <div className="flex flex-wrap gap-2 text-xs">
          {genre && (
            <span className="px-2 py-1 bg-blue-900/50 text-blue-300 rounded">
              {genre}
            </span>
          )}
          {book.pageCount && (
            <span className="px-2 py-1 bg-gray-800 text-gray-300 rounded">
              {book.pageCount} pages
            </span>
          )}
          {book.publishedDate && (
            <span className="px-2 py-1 bg-gray-800 text-gray-300 rounded">
              {book.publishedDate.split('-')[0]}
            </span>
          )}
          {isbn && (
            <span className="px-2 py-1 bg-gray-800 text-gray-300 rounded font-mono">
              {isbn}
            </span>
          )}
          {book.averageRating && (
            <span className="px-2 py-1 bg-yellow-900/50 text-yellow-300 rounded">
              ⭐ {book.averageRating}/5
            </span>
          )}
        </div>
      </div>

      {/* Import Button */}
      <div className="flex-shrink-0 flex items-center">
        <button
          onClick={onImport}
          disabled={importing}
          className={`px-4 py-2 rounded font-medium transition-colors ${
            importing
              ? 'bg-green-600 text-white cursor-not-allowed'
              : 'bg-blue-600 hover:bg-blue-700 text-white'
          }`}
        >
          {importing ? '✓ Added!' : '+ Add to Library'}
        </button>
      </div>
    </div>
  );
};

export default BookSearchModal;
