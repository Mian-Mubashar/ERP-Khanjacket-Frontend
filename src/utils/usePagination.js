import { useState, useMemo } from 'react';

/**
 * Client-side pagination hook that bounds the active page within totalPages
 * and automatically resets to page 1 when resetKey changes (without extra effect renders).
 */
export const usePagination = (items = [], pageSize = 10, resetKey = '') => {
  const [pageState, setPageState] = useState({ page: 1, key: resetKey });
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const activePage = pageState.key === resetKey ? pageState.page : 1;
  const currentPage = Math.min(Math.max(1, activePage), totalPages);
  const startIndex = (currentPage - 1) * pageSize;

  const paginatedItems = useMemo(() => {
    return items.slice(startIndex, startIndex + pageSize);
  }, [items, startIndex, pageSize]);

  const setCurrentPage = (nextPage) => {
    setPageState({ page: nextPage, key: resetKey });
  };

  return {
    currentPage,
    pageSize,
    totalItems,
    totalPages,
    startIndex,
    paginatedItems,
    setCurrentPage
  };
};
