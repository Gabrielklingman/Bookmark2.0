import React, { useState, useEffect, useRef, useMemo } from 'react';
import { db } from '../firebase/config';
import { collection, addDoc, updateDoc, serverTimestamp, doc } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';

// Placeholder icons (text-based)
const icons = {
  link: '🔗',
  text: '📝',
  starOutline: '⭐',
  starFilled: '🌟',
  folder: '📁',
  newFolder: '➕ Folder',
  tag: '🏷️',
  addTag: '➕',
};

const AddBookmarkModal = ({ onClose, folders, onNewFolderClick, initialBookmark }) => {
  const { currentUser } = useAuth();

  const [contentType, setContentType] = useState('link'); // 'link' or 'text'
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [textContent, setTextContent] = useState('');
  // Removed notes state
  const [selectedFolder, setSelectedFolder] = useState(null); // Stores folder ID
  const [currentTagInput, setCurrentTagInput] = useState('');
  const [addedTags, setAddedTags] = useState([]);
  // Unified folder search/create input
  const [folderSearchInput, setFolderSearchInput] = useState('');
  const [folderCreationError, setFolderCreationError] = useState('');
  // Removed isFavorite state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Ref for the modal content area
  const modalContentRef = useRef(null);

  // Dummy Data for Recently Used Tags (Folders now come from props)
  const recentlyUsedTags = ['React', 'TailwindCSS', 'Firebase', 'Productivity', 'Reading', 'WebDev'];

  // Populate form fields if an initialBookmark is provided (for editing)
  useEffect(() => {
    if (initialBookmark) {
      setContentType(initialBookmark.type || 'link');
      setUrl(initialBookmark.url || '');
      setTitle(initialBookmark.title || '');
      setTextContent(initialBookmark.textContent || '');
      // Removed setNotes from initialBookmark logic
      setSelectedFolder(initialBookmark.folderId || null);
      setAddedTags(initialBookmark.tags || []);
      // Set the folder search input to the selected folder's name if editing
      if (initialBookmark.folderId && folders) {
        const selectedFolderObj = folders.find(f => f.id === initialBookmark.folderId);
        if (selectedFolderObj) {
          setFolderSearchInput(selectedFolderObj.name);
        }
      }
    }
  }, [initialBookmark, folders]);

  // Effect to handle clicks outside the modal and Escape key press
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (modalContentRef.current && !modalContentRef.current.contains(event.target)) {
        onClose();
      }
    };

    const handleEscapeKey = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscapeKey);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscapeKey);
    };
  }, [onClose]);

  // Filter folders based on search input and sort to show most recent first
  const filteredAndSortedFolders = useMemo(() => {
    if (!folders || folders.length === 0) {
      return [];
    }
    
    let filtered = folders;
    
    // Filter by search input if there's any
    if (folderSearchInput.trim()) {
      filtered = folders.filter(folder => 
        folder.name.toLowerCase().includes(folderSearchInput.trim().toLowerCase())
      );
    }
    
    // Sort by createdAt descending and take top 4
    return [...filtered]
      .sort((a, b) => {
        const dateA = a.createdAt instanceof Date ? a.createdAt : (a.createdAt?.toDate ? a.createdAt.toDate() : new Date(0));
        const dateB = b.createdAt instanceof Date ? b.createdAt : (b.createdAt?.toDate ? b.createdAt.toDate() : new Date(0));
        return dateB.getTime() - dateA.getTime();
      })
      .slice(0, 4);
  }, [folders, folderSearchInput]);

  // Check if the current search input exactly matches an existing folder name
  const exactFolderMatch = useMemo(() => {
    if (!folderSearchInput.trim() || !folders) return null;
    return folders.find(folder => 
      folder.name.toLowerCase() === folderSearchInput.trim().toLowerCase()
    );
  }, [folders, folderSearchInput]);

  // --- Adjusted common classes for shorter height ---
  const commonInputClasses = "w-full py-2 px-3 border border-border-color rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-300 transition duration-200 bg-bg-primary text-text-primary";
  const primaryButtonClasses = "w-full py-2.5 px-5 rounded-xl font-semibold bg-gradient-to-r from-accent-start to-accent-end text-white hover:from-blue-700 hover:to-blue-100 focus:outline-none focus:ring-2 focus:ring-blue-300 focus:ring-offset-2 transition duration-200 disabled:opacity-50 disabled:cursor-not-allowed";
  const secondaryButtonClasses = "w-full py-2.5 px-5 rounded-xl text-text-secondary font-semibold bg-bg-secondary hover:bg-gray-200 border border-border-color focus:outline-none focus:ring-2 focus:ring-gray-300 focus:ring-offset-2 transition duration-200 disabled:opacity-50 disabled:cursor-not-allowed";

  const handleAddTag = (tag) => {
    const trimmedTag = tag.trim();
    if (trimmedTag && !addedTags.includes(trimmedTag)) {
      setAddedTags([...addedTags, trimmedTag]);
      setCurrentTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove) => {
    setAddedTags(addedTags.filter(tag => tag !== tagToRemove));
  };

  const handleFolderSelect = (folder) => {
    setSelectedFolder(folder.id === selectedFolder ? null : folder.id);
    setFolderSearchInput(folder.id === selectedFolder ? '' : folder.name);
    setFolderCreationError('');
  };

  const handleCreateNewFolder = async () => {
    setFolderCreationError('');
    const trimmedFolderName = folderSearchInput.trim();

    if (!trimmedFolderName) {
      setFolderCreationError('Folder name cannot be empty.');
      return;
    }
    if (!currentUser) {
      setFolderCreationError('You must be logged in to create folders.');
      return;
    }
    if (exactFolderMatch) {
      setFolderCreationError('A folder with this name already exists.');
      return;
    }

    setLoading(true);
    try {
      const newFolderRef = await addDoc(collection(db, 'users', currentUser.uid, 'folders'), {
        name: trimmedFolderName,
        parentId: null,
        order: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSelectedFolder(newFolderRef.id);
      setFolderCreationError('');
      console.log("New folder added successfully!");
    } catch (e) {
      console.error("Error creating new folder: ", e);
      setFolderCreationError('Failed to create folder. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setError('');
    setLoading(true);

    if (!currentUser) {
      setError('You must be logged in to add/edit bookmarks.');
      setLoading(false);
      return;
    }

    // Basic validation
    if (contentType === 'link' && !url.trim()) {
      setError('URL is required for link bookmarks.');
      setLoading(false);
      return;
    }
    if (contentType === 'text' && !textContent.trim()) {
      setError('Text content is required for text bookmarks.');
      setLoading(false);
      return;
    }
    if (!title.trim() && !url.trim() && !textContent.trim()) {
      setError('Title or content is required.');
      setLoading(false);
      return;
    }

    const bookmarkData = {
      userId: currentUser.uid,
      type: contentType,
      title: title.trim() || (contentType === 'link' ? url.trim() : textContent.trim().substring(0, 50) + '...'),
      // Removed notes from bookmarkData
      isFavorite: false,
      folderId: selectedFolder,
      tags: addedTags,
      updatedAt: serverTimestamp(),
    };

    if (contentType === 'link') {
      bookmarkData.url = url.trim();
    } else {
      bookmarkData.textContent = textContent.trim();
    }

    try {
      if (initialBookmark) {
        const bookmarkRef = doc(db, 'users', currentUser.uid, 'bookmarks', initialBookmark.id);
        await updateDoc(bookmarkRef, bookmarkData);
        console.log("Bookmark updated successfully!");
      } else {
        bookmarkData.createdAt = serverTimestamp();
        await addDoc(collection(db, 'users', currentUser.uid, 'bookmarks'), bookmarkData);
        console.log("Bookmark added successfully!");
      }
      onClose();
    } catch (e) {
      console.error("Error saving bookmark: ", e);
      setError('Failed to save bookmark. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div ref={modalContentRef} className="bg-bg-primary rounded-xl p-8 shadow-2xl max-w-2xl w-full relative my-8">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-text-secondary hover:text-text-primary text-2xl font-bold"
          aria-label="Close"
          disabled={loading}
        >
          &times;
        </button>

        <h2 className="text-3xl font-bold text-center text-text-primary mb-8">
          {initialBookmark ? 'Edit Bookmark' : 'Add New Bookmark'}
        </h2>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}

        {/* Input Type Selection */}
        <div className="mb-6">
          <label className="block text-text-primary text-sm font-medium mb-2">Content Type</label>
          <div className="flex gap-4">
            <button
              onClick={() => setContentType('link')}
              className={`flex-1 p-1.5 rounded-xl border-2 transition duration-200 ${loading ? 'opacity-50 cursor-not-allowed' : ''} ${contentType === 'link' ? 'border-accent-start bg-blue-50 shadow-md' : 'border-border-color bg-bg-secondary hover:bg-gray-100'}`}
              disabled={loading}
            >
              <span className="text-xl block">{icons.link}</span> {/* Reduced icon size and removed mb-2 */}
              <span className="font-semibold text-text-primary">Link</span>
            </button>
            <button
              onClick={() => setContentType('text')}
              className={`flex-1 p-1.5 rounded-xl border-2 transition duration-200 ${loading ? 'opacity-50 cursor-not-allowed' : ''} ${contentType === 'text' ? 'border-accent-start bg-blue-50 shadow-md' : 'border-border-color bg-bg-secondary hover:bg-gray-100'}`}
              disabled={loading}
            >
              <span className="text-xl block">{icons.text}</span> {/* Reduced icon size and removed mb-2 */}
              <span className="font-semibold text-text-primary">Text</span>
            </button>
          </div>
        </div>

        {/* Content Input Forms */}
        <div className="space-y-4 mb-6">
          {contentType === 'link' && (
            <div className="relative">
              <label htmlFor="bookmark-url" className="sr-only">URL</label>
              <input
                type="url"
                id="bookmark-url"
                placeholder="URL (e.g., https://example.com)"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className={commonInputClasses}
                required
                disabled={loading}
              />
            </div>
          )}
          <div>
            <label htmlFor="bookmark-title" className="sr-only">Title (Optional)</label>
            <input
              type="text"
              id="bookmark-title"
              placeholder="Title (Optional)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={commonInputClasses}
              disabled={loading}
            />
          </div>
          {contentType === 'text' && (
            <div>
              <label htmlFor="bookmark-text-content" className="sr-only">Text Content</label>
              <textarea
                id="bookmark-text-content"
                placeholder="Your text content here..."
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                className={`${commonInputClasses} h-32 resize-y`}
                required
                disabled={loading}
              ></textarea>
            </div>
          )}
        </div>

        {/* Notes Field - This section is now completely removed */}

        {/* Folder Selection */}
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-text-primary mb-3">Add to Folder</h3>
          {/* Unified search/create input */}
          <div className="flex gap-2 mb-3">
            <input
              type="text"
              placeholder="Search folders or type new folder name..."
              value={folderSearchInput}
              onChange={(e) => {
                setFolderSearchInput(e.target.value);
                setFolderCreationError('');
                // Clear selection if user is typing something different
                if (selectedFolder && folders) {
                  const selectedFolderObj = folders.find(f => f.id === selectedFolder);
                  if (selectedFolderObj && selectedFolderObj.name !== e.target.value) {
                    setSelectedFolder(null);
                  }
                }
              }}
              onKeyPress={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (!exactFolderMatch && folderSearchInput.trim()) {
                    handleCreateNewFolder();
                  }
                }
              }}
              className={`${commonInputClasses} flex-grow`}
              disabled={loading}
            />
            <button
              onClick={handleCreateNewFolder}
              className={`p-2 rounded-lg bg-bg-secondary hover:bg-gray-200 text-text-secondary transition duration-200 ${loading || !folderSearchInput.trim() || exactFolderMatch ? 'opacity-50 cursor-not-allowed' : ''}`}
              aria-label="Create new folder"
              disabled={loading || !folderSearchInput.trim() || exactFolderMatch}
              title={exactFolderMatch ? 'Folder already exists' : 'Create new folder'}
            >
              {icons.addTag}
            </button>
          </div>
          {folderCreationError && (
            <p className="text-red-500 text-xs mt-1 mb-3">{folderCreationError}</p>
          )}

          <div className="flex flex-wrap gap-3 max-h-32 overflow-y-auto custom-scrollbar p-1 -m-1">
            {filteredAndSortedFolders.length > 0 ? (
              filteredAndSortedFolders.map((folder) => (
                <button
                  key={folder.id}
                  onClick={() => handleFolderSelect(folder)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-full border-2 transition duration-200 text-sm font-medium ${loading ? 'opacity-50 cursor-not-allowed' : ''} ${selectedFolder === folder.id ? 'border-accent-start bg-blue-50 text-blue-800 shadow-sm' : 'border-border-color bg-bg-secondary text-text-secondary hover:bg-gray-100'}`}
                  disabled={loading}
                >
                  <span className="text-lg">{icons.folder}</span>
                  <span>{folder.name}</span>
                </button>
              ))
            ) : folderSearchInput.trim() ? (
              <p className="text-text-secondary text-sm p-2">No folders found matching "{folderSearchInput}". Click + to create it.</p>
            ) : (
              <p className="text-text-secondary text-sm p-2">No recent folders to display.</p>
            )}
          </div>
        </div>

        {/* Tagging Option */}
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-text-primary mb-3">Add Tags</h3>
          <div className="flex gap-2 mb-3">
            <input
              type="text"
              placeholder="Type tag and press Enter"
              value={currentTagInput}
              onChange={(e) => setCurrentTagInput(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTag(currentTagInput);
                }
              }}
              className={`${commonInputClasses} flex-grow`}
              disabled={loading}
            />
            <button
              onClick={() => handleAddTag(currentTagInput)}
              className={`p-2 rounded-lg bg-bg-secondary hover:bg-gray-200 text-text-secondary transition duration-200 ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
              aria-label="Add tag"
              disabled={loading}
            >
              {icons.addTag}
            </button>
          </div>
          <div className="flex flex-wrap gap-2 mb-4">
            {addedTags.map((tag) => (
              <span
                key={tag}
                className="flex items-center bg-blue-100 text-blue-800 text-sm px-3 py-1 rounded-full font-medium cursor-pointer hover:bg-blue-200 transition duration-200"
                onClick={() => handleRemoveTag(tag)}
              >
                {tag} <span className="ml-1 text-xs">×</span>
              </span>
            ))}
          </div>
          <h4 className="text-md font-medium text-text-primary mb-2">Recently Used Tags:</h4>
          <div className="flex flex-wrap gap-2">
            {recentlyUsedTags.map((tag) => (
              <button
                key={`recent-${tag}`}
                onClick={() => handleAddTag(tag)}
                className={`bg-bg-secondary text-text-secondary text-sm px-3 py-1 rounded-full font-medium hover:bg-gray-200 transition duration-200 ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
                disabled={loading}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-4">
          <button onClick={onClose} className={secondaryButtonClasses} disabled={loading}>
            Cancel
          </button>
          <button onClick={handleSave} className={primaryButtonClasses} disabled={loading}>
            {loading ? (initialBookmark ? 'Updating...' : 'Saving...') : (initialBookmark ? 'Update Bookmark' : 'Save Bookmark')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AddBookmarkModal;