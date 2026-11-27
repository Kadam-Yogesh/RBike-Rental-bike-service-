import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/store/session';
export function useData<T>(key: string, loader: () => Promise<T>, enabled = true) {
  const { user, preview } = useSession();
  return useQuery({ queryKey: [user?._id ?? 'guest', preview ?? 'live', key], queryFn: loader, enabled, retry: 1, staleTime: 30000 });
}
