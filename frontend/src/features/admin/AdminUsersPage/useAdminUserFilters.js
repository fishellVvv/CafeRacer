import { useEffect, useState } from "react";

export function useAdminUserFilters() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const searchTerm = search.trim();
  const waitingForSearch = searchTerm !== debouncedSearch;
  const filters = {
    ...(debouncedSearch && { search: debouncedSearch }),
    ...(role && { role }),
    ...(status && { status }),
  };

  useEffect(() => {
    if (!waitingForSearch) return;
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 300);
    return () => clearTimeout(timer);
  }, [searchTerm, waitingForSearch]);

  function changeFilter(setFilter, value) {
    setFilter(value);
    setPage(1);
  }

  function reset() {
    setSearch("");
    setDebouncedSearch("");
    setRole("");
    setStatus("");
    setPage(1);
  }

  return { page, setPage, filters, waitingForSearch, search, role, status, reset,
    onSearch: value => changeFilter(setSearch, value), onRole: value => changeFilter(setRole, value),
    onStatus: value => changeFilter(setStatus, value) };
}
