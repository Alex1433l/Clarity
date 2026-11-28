import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';

export function useSidebarCollapsed() {
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setCollapsed(false);
      setLoadedUserId(null);
      return;
    }

    let active = true;
    supabase
      .from('profiles')
      .select('sidebar_collapsed')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        setCollapsed(data?.sidebar_collapsed === true);
        setLoadedUserId(user.id);
      });

    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    if (!user || loadedUserId !== user.id) return;
    void supabase
      .from('profiles')
      .update({ sidebar_collapsed: collapsed, updated_at: new Date().toISOString() })
      .eq('user_id', user.id);
  }, [collapsed, loadedUserId, user]);

  return { collapsed, setCollapsed };
}
