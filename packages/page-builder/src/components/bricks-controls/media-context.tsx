import React, { createContext, useContext } from 'react';

export interface MediaPickerContextValue {
  /** Open the host app's Media Library / Upload modal and invoke `onSelect` with the chosen URL. */
  openMediaPicker?: (
    onSelect: (url: string) => void,
    options?: { title?: string; initialTab?: 'library' | 'upload' },
  ) => void;
}

const MediaPickerContext = createContext<MediaPickerContextValue>({});

export function MediaPickerProvider({
  openMediaPicker,
  children,
}: {
  openMediaPicker?: (onSelect: (url: string) => void, options?: { title?: string }) => void;
  children: React.ReactNode;
}) {
  return (
    <MediaPickerContext.Provider value={{ openMediaPicker }}>
      {children}
    </MediaPickerContext.Provider>
  );
}

export function useMediaPicker() {
  return useContext(MediaPickerContext);
}
