import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api.js';

export type TeamOption = {
  _id: string;
  name: string;
  nameEn?: string;
  color: string;
  active: boolean;
};

export function TeamFilter({
  value,
  onChange,
  label = 'Team',
  includeAll = true,
}: {
  value: string;
  onChange: (teamId: string) => void;
  label?: string;
  includeAll?: boolean;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ['team-filter'],
    queryFn: () => api<{ items: TeamOption[] }>('/api/teams'),
  });
  const teams = data?.items ?? [];

  return (
    <label className="block min-w-56">
      <span className="mb-1 block text-sm font-medium text-ink-muted">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-surface-sunken bg-white px-3 py-2 text-sm"
      >
        {includeAll && <option value="">All teams</option>}
        {isLoading && <option disabled>Loading teams...</option>}
        {teams.map((team) => (
          <option key={team._id} value={team._id}>
            {team.nameEn ? `${team.nameEn} - ${team.name}` : team.name}
          </option>
        ))}
      </select>
    </label>
  );
}
