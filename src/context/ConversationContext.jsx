import React, { createContext, useState, useContext, useCallback } from 'react';

export const ConversationContext = createContext({
  sessionContext: {
    lastImage: null,
    lastAnalysis: '',
    lastType: 'Scene',
    lastObjects: [],
    history: [],
    ocrDocument: null,
  },
  updateSessionContext: () => {},
  clearSessionContext: () => {},
  setOcrDocument: () => {},
  getNextOcrSection: () => null,
  getCurrentOcrSection: () => null,
});

export const ConversationProvider = ({ children }) => {
  const [sessionContext, setSessionContext] = useState({
    lastImage: null,
    lastAnalysis: '',
    lastType: 'Scene',
    lastObjects: [],
    history: [],
    ocrDocument: null, // { text, sections: [], currentIndex: 0, isMedication: false }
  });

  const updateSessionContext = useCallback(({ image = null, analysis = '', type = 'Scene', objects = [] }) => {
    setSessionContext((prev) => ({
      ...prev,
      lastImage: image || prev.lastImage,
      lastAnalysis: analysis || prev.lastAnalysis,
      lastType: type || prev.lastType,
      lastObjects: objects.length > 0 ? objects : prev.lastObjects,
      history: [
        {
          timestamp: Date.now(),
          analysis,
          type,
        },
        ...prev.history.slice(0, 9),
      ],
    }));
  }, []);

  const setOcrDocument = useCallback(({ text = '', sections = [], isMedication = false }) => {
    setSessionContext((prev) => ({
      ...prev,
      ocrDocument: {
        text,
        sections: sections.length > 0 ? sections : (text ? [text] : []),
        currentIndex: 0,
        isMedication,
      },
    }));
  }, []);

  const getNextOcrSection = useCallback(() => {
    let result = null;
    setSessionContext((prev) => {
      const doc = prev.ocrDocument;
      if (!doc || !doc.sections || doc.sections.length === 0) return prev;
      const nextIndex = doc.currentIndex + 1;
      if (nextIndex >= doc.sections.length) {
        result = {
          section: null,
          hasMore: false,
          message: "That is the end of the document.",
        };
        return prev;
      }

      const nextSectionText = doc.sections[nextIndex];
      const isLast = nextIndex === doc.sections.length - 1;
      result = {
        section: nextSectionText,
        index: nextIndex,
        total: doc.sections.length,
        hasMore: !isLast,
        message: isLast
          ? `Final part: ${nextSectionText}. That is the end of the document.`
          : `Part ${nextIndex + 1}: ${nextSectionText}. Say continue for the next part.`,
      };

      return {
        ...prev,
        ocrDocument: {
          ...doc,
          currentIndex: nextIndex,
        },
      };
    });
    return result;
  }, []);

  const getCurrentOcrSection = useCallback(() => {
    const doc = sessionContext.ocrDocument;
    if (!doc || !doc.sections || doc.sections.length === 0) return null;
    return doc.sections[doc.currentIndex] || doc.text;
  }, [sessionContext.ocrDocument]);

  const clearSessionContext = useCallback(() => {
    setSessionContext({
      lastImage: null,
      lastAnalysis: '',
      lastType: 'Scene',
      lastObjects: [],
      history: [],
      ocrDocument: null,
    });
  }, []);

  return (
    <ConversationContext.Provider
      value={{
        sessionContext,
        updateSessionContext,
        clearSessionContext,
        setOcrDocument,
        getNextOcrSection,
        getCurrentOcrSection,
      }}
    >
      {children}
    </ConversationContext.Provider>
  );
};

export const useConversationContext = () => {
  const context = useContext(ConversationContext);
  if (!context) {
    throw new Error('useConversationContext must be used within ConversationProvider');
  }
  return context;
};
