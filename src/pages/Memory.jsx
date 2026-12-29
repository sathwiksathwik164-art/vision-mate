import React, { useState, useEffect } from 'react';
import { FiBookmark, FiMapPin, FiPlus, FiTrash2, FiVolume2, FiSearch, FiCompass, FiClock, FiCheck, FiNavigation, FiAlertTriangle, FiFileText, FiEye, FiPlay, FiStar, FiInfo, FiSliders, FiMessageSquare, FiX } from 'react-icons/fi';
import PageContainer from '../layout/PageContainer';
import PageTitle from '../components/ui/PageTitle';
import PrimaryButton from '../components/ui/PrimaryButton';
import SecondaryButton from '../components/ui/SecondaryButton';
import SectionCard from '../components/ui/SectionCard';
import SearchBar from '../components/ui/SearchBar';
import ModalComponent from '../components/feedback/ModalComponent';
import ReusableInput from '../components/ui/ReusableInput';
import useSpeech from '../hooks/useSpeech';
import { memoryStorage } from '../services/memoryStorage';
import { useToast } from '../hooks/useToast';

export const Memory = () => {
  const { speak } = useSpeech();
  const { addToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [items, setItems] = useState([]);
  const [selectedMemory, setSelectedMemory] = useState(null); // For detail modal

  useEffect(() => {
    setItems(memoryStorage.getMemories());
  }, []);

  const categoryFilters = [
    { id: 'All', label: 'All Memories' },
    { id: 'Object', label: 'Objects' },
    { id: 'Document', label: 'Documents' },
    { id: 'Scene', label: 'Scenes' },
    { id: 'Hazard', label: 'Hazards' },
    { id: 'Favorites', label: 'Favorites ★' },
  ];

  const handleReplayVoice = (item) => {
    const textToSpeak = item.summary || item.text || item.name;
    speak(`AI Memory Recall: ${item.name}. ${textToSpeak}`);
    addToast(`Replaying voice recall for ${item.name}`, 'info');
  };

  const handleToggleFavorite = (id, name, currentState) => {
    const updated = memoryStorage.toggleFavorite(id);
    setItems(updated);
    const msg = !currentState ? `Saved "${name}" to Favorites` : `Removed "${name}" from Favorites`;
    speak(msg);
    addToast(msg, 'success');
  };

  const handleRemove = (id, name) => {
    const updated = memoryStorage.deleteMemory(id);
    setItems(updated);
    if (selectedMemory && selectedMemory.id === id) {
      setSelectedMemory(null);
    }
    speak(`Deleted ${name} from Smart Memory`);
    addToast(`Deleted ${name}`, 'warning');
  };

  const handleClearAll = () => {
    memoryStorage.clearAll();
    setItems([]);
    setSelectedMemory(null);
    speak('Cleared all Smart Memory entries');
    addToast('Cleared Smart Memory storage', 'info');
  };

  // Filter items by category and natural search query
  const filteredItems = items.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.summary && item.summary.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.text && item.text.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.userQuestion && item.userQuestion.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.detectedObjects && item.detectedObjects.some((o) => o.toLowerCase().includes(searchQuery.toLowerCase())));

    let matchesCategory = true;
    if (selectedCategory === 'Favorites') {
      matchesCategory = !!item.isFavorite;
    } else if (selectedCategory !== 'All') {
      matchesCategory = item.type === selectedCategory;
    }

    return matchesSearch && matchesCategory;
  });

  // Group filtered items by Timeline (Today, Yesterday, Earlier)
  const todayItems = filteredItems.filter((i) => i.timeGroup === 'Today' || !i.timeGroup);
  const yesterdayItems = filteredItems.filter((i) => i.timeGroup === 'Yesterday');
  const earlierItems = filteredItems.filter((i) => i.timeGroup === 'Earlier');

  const renderMemoryGroup = (groupTitle, memoryList) => {
    if (memoryList.length === 0) return null;

    return (
      <div key={groupTitle} className="mb-6">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-400 mb-3 flex items-center gap-2">
          <FiClock className="text-accent-500" /> {groupTitle} ({memoryList.length})
        </h3>

        <div className="space-y-3.5">
          {memoryList.map((item) => (
            <div
              key={item.id}
              className={`glass-card p-4 sm:p-5 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 border transition-all duration-300 ${
                item.type === 'Hazard'
                  ? 'border-danger-500/40 bg-danger-500/5 shadow-[0_0_15px_rgba(239,68,68,0.15)]'
                  : 'hover:border-primary-500/40'
              }`}
            >
              <div className="flex items-start gap-4">
                {/* Thumbnail Preview or Category Icon */}
                {item.thumbnail ? (
                  <img
                    src={item.thumbnail}
                    alt={item.name}
                    className="w-16 h-16 rounded-2xl object-cover border border-gray-300 dark:border-gray-700 flex-shrink-0 shadow-sm"
                  />
                ) : (
                  <div
                    className={`p-3.5 rounded-2xl border flex-shrink-0 mt-0.5 ${
                      item.type === 'Hazard'
                        ? 'bg-danger-500/10 text-danger-500 border-danger-500/20'
                        : item.type === 'Document'
                        ? 'bg-accent-500/10 text-accent-500 border-accent-500/20'
                        : item.type === 'Object'
                        ? 'bg-primary-500/10 text-primary-500 border-primary-500/20'
                        : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                    }`}
                  >
                    {item.type === 'Hazard' ? (
                      <FiAlertTriangle className="text-2xl" />
                    ) : item.type === 'Document' ? (
                      <FiFileText className="text-2xl" />
                    ) : item.type === 'Object' ? (
                      <FiBookmark className="text-2xl" />
                    ) : (
                      <FiEye className="text-2xl" />
                    )}
                  </div>
                )}

                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <h4 className="text-base font-bold text-gray-900 dark:text-white">
                      {item.name}
                    </h4>
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase ${
                        item.type === 'Hazard'
                          ? 'bg-danger-500/20 text-danger-500 border border-danger-500/30'
                          : item.type === 'Document'
                          ? 'bg-accent-500/10 text-accent-500 border border-accent-500/20'
                          : item.type === 'Object'
                          ? 'bg-primary-500/10 text-primary-500 border border-primary-500/20'
                          : 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                      }`}
                    >
                      {item.type}
                    </span>
                  </div>

                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1">
                    <FiNavigation className="text-accent-500 text-xs" /> {item.location}
                  </p>

                  <p className="text-xs text-gray-700 dark:text-gray-300 mt-1.5 font-medium line-clamp-2 leading-relaxed">
                    {item.summary || item.text}
                  </p>

                  {/* Detected Objects Chips */}
                  {item.detectedObjects && item.detectedObjects.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {item.detectedObjects.map((obj, i) => (
                        <span
                          key={i}
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 capitalize"
                        >
                          {obj}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Action Toolbar */}
              <div className="flex items-center gap-2 self-end sm:self-center">
                <button
                  onClick={() => handleToggleFavorite(item.id, item.name, item.isFavorite)}
                  aria-label={item.isFavorite ? 'Unfavorite memory' : 'Mark memory as favorite'}
                  className={`p-2.5 rounded-xl border transition-colors ${
                    item.isFavorite
                      ? 'bg-amber-500/20 text-amber-500 border-amber-500/40'
                      : 'text-gray-400 border-gray-200 dark:border-gray-700 hover:text-amber-500'
                  }`}
                >
                  <FiStar className="text-lg fill-current" />
                </button>

                <SecondaryButton onClick={() => setSelectedMemory(item)} size="sm">
                  Details
                </SecondaryButton>

                <PrimaryButton onClick={() => handleReplayVoice(item)} icon={FiPlay} size="sm">
                  Replay Audio
                </PrimaryButton>

                <button
                  onClick={() => handleRemove(item.id, item.name)}
                  aria-label={`Delete ${item.name} from memory`}
                  className="p-2.5 rounded-xl text-gray-400 hover:text-danger-500 hover:bg-danger-500/10 transition-colors"
                >
                  <FiTrash2 className="text-lg" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <PageContainer ariaLabel="Smart Memory Long-Term System Page">
      <PageTitle
        title="Smart AI Long-Term Memory"
        subtitle="Long-term memory system indexing spatial item locations, documents, and safety hazard alerts"
        action={
          items.length > 0 && (
            <SecondaryButton onClick={handleClearAll} icon={FiTrash2} size="sm">
              Clear Memories
            </SecondaryButton>
          )
        }
      />

      {/* Search & Category Filter Chips */}
      <div className="mb-6 space-y-3">
        <SearchBar
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onClear={() => setSearchQuery('')}
          placeholder="Ask memory: 'Where is my bottle?', 'Show medicines', 'Find classroom'..."
        />

        <div className="flex flex-wrap gap-2 pt-1">
          {categoryFilters.map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                setSelectedCategory(cat.id);
                speak(`Filter ${cat.label} selected`);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all border ${
                selectedCategory === cat.id
                  ? 'bg-primary-500 text-white border-primary-500 shadow-sm'
                  : 'glass-card text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Timeline Grouped Memory List */}
      <SectionCard
        title="Indexed AI Memories"
        subtitle={`${filteredItems.length} memories found`}
      >
        {filteredItems.length === 0 ? (
          <p className="text-sm text-gray-500 py-8 text-center">
            No long-term memories matched your search or category filter.
          </p>
        ) : (
          <div>
            {renderMemoryGroup('Today', todayItems)}
            {renderMemoryGroup('Yesterday', yesterdayItems)}
            {renderMemoryGroup('Earlier', earlierItems)}
          </div>
        )}
      </SectionCard>

      {/* MEMORY DETAIL MODAL */}
      {selectedMemory && (
        <ModalComponent
          isOpen={!!selectedMemory}
          onClose={() => setSelectedMemory(null)}
          title={`Memory Detail: ${selectedMemory.name}`}
          footer={
            <div className="flex items-center justify-between w-full">
              <SecondaryButton onClick={() => handleRemove(selectedMemory.id, selectedMemory.name)} icon={FiTrash2} size="sm">
                Delete Memory
              </SecondaryButton>
              <PrimaryButton onClick={() => handleReplayVoice(selectedMemory)} icon={FiPlay} size="sm">
                Replay Voice Recall
              </PrimaryButton>
            </div>
          }
        >
          <div className="space-y-4">
            {selectedMemory.thumbnail && (
              <img
                src={selectedMemory.thumbnail}
                alt={selectedMemory.name}
                className="w-full max-h-56 object-cover rounded-2xl border border-gray-300 dark:border-gray-700"
              />
            )}

            <div className="p-4 rounded-2xl glass-card bg-primary-500/10 border border-primary-500/30">
              <span className="text-xs font-bold text-primary-500 uppercase tracking-wider block mb-1">
                Indexed Summary:
              </span>
              <p className="text-base font-bold text-gray-900 dark:text-white leading-relaxed">
                {selectedMemory.summary || selectedMemory.text}
              </p>
            </div>

            {selectedMemory.location && (
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                <FiNavigation className="text-accent-500 text-sm" /> Location: {selectedMemory.location}
              </p>
            )}

            {selectedMemory.text && (
              <div className="p-3.5 rounded-2xl glass-card">
                <span className="text-xs font-bold text-accent-500 uppercase tracking-wider block mb-1">
                  Extracted Document / Text:
                </span>
                <p className="text-xs font-mono text-gray-800 dark:text-gray-200 whitespace-pre-wrap">
                  {selectedMemory.text}
                </p>
              </div>
            )}

            {selectedMemory.detectedObjects && selectedMemory.detectedObjects.length > 0 && (
              <div>
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1">
                  Detected Objects:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedMemory.detectedObjects.map((obj, i) => (
                    <span key={i} className="text-xs font-semibold px-3 py-1 rounded-full bg-accent-500/10 text-accent-500 border border-accent-500/20 capitalize">
                      {obj}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </ModalComponent>
      )}
    </PageContainer>
  );
};

export default Memory;
