import React, { createContext, useContext, useState } from 'react';
import type { SpreadsheetTableData } from '../../types/models';

interface WorkspaceDataContextValue {
  activeTable: SpreadsheetTableData | null;
  setActiveTable: (data: SpreadsheetTableData | null) => void;
}

const WorkspaceDataContext = createContext<WorkspaceDataContextValue | undefined>(undefined);

export const WorkspaceDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTable, setActiveTable] = useState<SpreadsheetTableData | null>(null);

  return (
    <WorkspaceDataContext.Provider value={{ activeTable, setActiveTable }}>
      {children}
    </WorkspaceDataContext.Provider>
  );
};

export function useWorkspaceData(): WorkspaceDataContextValue {
  const ctx = useContext(WorkspaceDataContext);
  if (!ctx) {
    throw new Error('useWorkspaceData harus digunakan di dalam WorkspaceDataProvider.');
  }
  return ctx;
}
