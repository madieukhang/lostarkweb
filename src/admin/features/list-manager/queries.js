import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createListEntry,
  deleteListEntry,
  fetchListEntries,
  updateListEntry,
} from './api';

export const LIST_MANAGER_QUERY_KEY = ['admin', 'loalogs', 'entries'];

export function useListEntries(params) {
  return useQuery({
    queryKey: [...LIST_MANAGER_QUERY_KEY, params],
    queryFn: ({ signal }) => fetchListEntries(params, signal),
    staleTime: 15_000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });
}

export function useCreateEntryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => createListEntry(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LIST_MANAGER_QUERY_KEY });
    },
  });
}

export function useUpdateEntryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => updateListEntry(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LIST_MANAGER_QUERY_KEY });
    },
  });
}

export function useDeleteEntryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, type }) => deleteListEntry(id, type),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LIST_MANAGER_QUERY_KEY });
    },
  });
}
