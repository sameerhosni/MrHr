# Teams Implementation Plan

## Overview

Implement **Teams** functionality to enable better organization of employees for Saudi SMEs with 10-50 employees.

> **Terminology:** Using "Teams" instead of "Departments" — more natural and friendlier.

## What is a Team?

In the context of avaiLo WorkForce:

**Definition:** A team is a group of employees within a company who work together under common management and often have similar shifts, goals, or responsibilities.

**Examples:**
- الفريق المبيعات (Sales Team)
- فريق العمليات (Operations Team)
- الموارد البشرية (HR Team)
- فريق المستودعات (Logistics Team)

**What a Team is NOT:**
- A shift (Morning/Evening teams are separate)
- A permission group (role-based)
- A location (offices are company-level)

## Use Cases

### For Khalid (SME Owner/Admin)
- View all teams in his company
- Create/edit/delete teams
- Assign manager to each team
- View team stats (attendance, points, performance)
- Filter dashboard by team
- Compare teams in reports

### For Noura (HR Manager)
- Manage teams assigned to her
- View team composition and active members
- Filter approvals by team
- Approve/reject leave requests by team
- Generate team-specific reports

### For Ahmed (Employee - Office-based)
- See which team he belongs to
- See his team members
- Compete on team leaderboard
- View team performance

### For Faisal (Employee - Field worker)
- See which team he belongs to
- See his team members (important for field coordination)
- Receive WhatsApp notifications about his team

## Current State Analysis

### Existing User Model
```javascript
{
  companyId,
  name,
  email,
  phone,
  role: 'employee' | 'manager' | 'admin',
  locale: 'ar' | 'en',
  biometrics: { fingerprintEnrolled, faceEnrolled, voiceEnrolled },
  gamification: { ... },
  flags: { ... },
}
```

**Gaps:**
- No team/department field
- Team manager relationship not defined
- No way to group employees beyond company level

### Existing Screens

| Screen | Current Behavior | Gap |
|--------|------------------|-----|
| Web Overview | Shows company-wide stats | No team filter |
| Web Approvals | Lists all pending requests | No team grouping |
| Web Reports | Company-wide reports | No team filtering |
| Web Leaderboard | Company-wide leaderboard | No team filter |
| Mobile Leaderboard | Company-wide leaderboard | No team badge |
| Mobile Profile | Basic user info | No team info |
| Web Bulk Invite | Role selection only | No team assignment |

## Data Model Design

### Team Model

```javascript
// apps/api/src/models/Team.ts
const TeamSchema = new Schema({
  companyId: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
  name: { type: String, required: true, trim: true }, // Arabic primary
  nameEn: { type: String, trim: true }, // Optional English name
  description: { type: String, trim: true, default: '' },
  managerId: { type: Types.ObjectId, ref: 'User', index: true }, // Team manager
  color: { type: String, default: '#3B82F6' }, // Visual identification
  order: { type: Number, default: 0 }, // Display order
  active: { type: Boolean, default: true, index: true }, // Can be archived
}, { timestamps: true });

export const Team = model('Team', TeamSchema);
```

### Updated User Model

```javascript
// Add to apps/api/src/models/User.ts
teamId: { type: Types.ObjectId, ref: 'Team', default: null, index: true },
```

### Relationship Diagram

```
Company (1)
├── Teams (N)
│   ├── Team: Sales (المبيعات)
│   │   ├── Employees: 12
│   │   └── Manager: Noura
│   ├── Team: Operations (العمليات)
│   │   ├── Employees: 8
│   │   └── Manager: Khalid
│   ├── Team: HR (الموارد البشرية)
│   │   ├── Employees: 5
│   │   └── Manager: Khalid
│   └── Team: Logistics (المستودعات)
│       ├── Employees: 15
│       └── Manager: Khalid
└── Employees without team (N)
    ├── Unassigned new hires
    └── Cross-functional workers
```

## Backend Implementation

### Phase 1: API Routes

**File:** `apps/api/src/routes/teams.ts`

| Endpoint | Method | Description | Access |
|----------|--------|-------------|--------|
| `GET /api/teams` | List all teams (active + archived) | Manager, Admin |
| `POST /api/teams` | Create new team | Admin only |
| `PATCH /api/teams/:id` | Update team details | Admin, Team Manager |
| `DELETE /api/teams/:id` | Delete/archive team | Admin only |
| `GET /api/teams/:id/members` | Get team members (with attendance) | Team Manager |
| `GET /api/teams/stats` | Aggregated stats by team | Manager, Admin |

**Implementation Details:**

```javascript
// GET /api/teams
// Returns: [{ id, name, nameEn, managerId, memberCount, active, color }]

// POST /api/teams
// Body: { name, nameEn?, description, managerId, color?, order? }
// Validation: Name unique within company

// PATCH /api/teams/:id
// Body: { name?, nameEn?, description?, managerId?, active?, color?, order? }
// Rules: Manager must be in same company, name must be unique

// DELETE /api/teams/:id
// Instead of hard delete: set active = false (archive)
// Validation: Cannot delete if team has active employees

// GET /api/teams/:id/members
// Returns: [{ userId, name, email, phone, attendance: { ... } }]
// Includes today's attendance, streak, last check-in

// GET /api/teams/stats
// Returns: [{ teamId, name, memberCount, onTimeToday, absentToday, avgPoints, topPerformers: [] }]
```

### Phase 2: Integration Points

#### Dashboard API Update

**File:** `apps/api/src/routes/dashboard.ts`

```javascript
// Add team filter parameter
dashboardRouter.get(
  '/live',
  requireAuth,
  requireRole('manager', 'admin'),
  async (req: AuthedRequest, res, next) => {
    const { teamId } = req.query;
    const companyId = req.auth!.companyId;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    // Filter by team if provided
    const userFilter = teamId ? { companyId, teamId } : { companyId, role: { $ne: 'admin' } };

    const [employeeCount, onTime, absent, active] = await Promise.all([
      User.countDocuments(userFilter),
      Attendance.countDocuments({
        ...userFilter,
        checkInAt: { $gte: todayStart },
        onTime: true,
      }),
      Attendance.countDocuments({
        ...userFilter,
        checkInAt: { $gte: todayStart },
        onTime: false,
      }),
      Attendance.countDocuments({ companyId, checkOutAt: null }),
    ]);

    // Get active employees with team info
    const activeList = await Attendance.find({ companyId, checkOutAt: null })
      .populate('userId', 'name email phone teamId')
      .sort({ checkInAt: -1 })
      .limit(50);

    res.json({
      stats: { employeeCount, onTime, absent, active },
      activeList,
      filter: teamId,
    });
  }
);
```

#### Approvals API Update

**File:** `apps/api/src/routes/requests.ts`

```javascript
// Update GET /api/requests/pending to support team filter
requestsRouter.get(
  '/pending',
  requireAuth,
  requireRole('manager', 'admin'),
  async (req: AuthedRequest, res, next) => {
    try {
      const { teamId } = req.query;
      const filter: any = { companyId: req.auth!.companyId, status: 'pending' };

      // Add team filter if provided
      if (teamId) {
        filter.userId = { $in: await User.find({ companyId: req.auth!.companyId, teamId }).distinct('_id') };
      }

      const items = await RequestModel.find(filter)
        .sort({ createdAt: -1 })
        .populate('userId', 'name email teamId');

      res.json({ items, filter: teamId });
    } catch (err) {
      next(err);
    }
  }
);
```

#### Leaderboard API Update

**File:** `apps/api/src/routes/leaderboard.ts`

```javascript
// Add teamId filter parameter
export const leaderboardRouter = Router();

leaderboardRouter.get(
  '/',
  requireAuth,
  async (req: AuthedRequest, res, next) => {
    try {
      const { period, view, teamId } = req.query;

      // Build filter
      const filter: any = { companyId: req.auth!.companyId };

      // Add team filter
      if (teamId) {
        filter.teamId = teamId;
      }

      // Get users with filters
      let users = await User.find(filter)
        .populate('teamId', 'name nameEn')
        .sort({ totalPoints: -1 });

      // Apply dignity rule (initials only for rank > 10)
      const top10 = users.slice(0, 10);
      const otherUsers = users.slice(10).map(u => ({
        ...u,
        name: u.name.substring(0, 2).toUpperCase()
      }));

      res.json({
        period: period || 'all',
        view: view || 'individual',
        teamId,
        top10: top10.map(u => ({
          id: u._id,
          name: u.name,
          totalPoints: u.gamification.totalPoints,
          streakDays: u.gamification.streakDays,
          team: u.teamId?.name || '—',
          rank: top10.findIndex(t => t._id === u._id) + 1,
        })),
        others: otherUsers,
      });
    } catch (err) {
      next(err);
    }
  }
);
```

#### Reports API Update

**File:** `apps/api/src/routes/reports.ts`

Add `teamId` query parameter to all report endpoints:
- `GET /api/reports/mudad?teamId=`
- `GET /api/reports/personal/pdf?teamId=`

#### Attendance API Update

**File:** `apps/api/src/routes/attendance.ts`

No changes needed — attendance remains company/team-agnostic.
Team membership affects display, not core attendance logic.

### Phase 3: Audit Logging

**File:** `apps/api/src/services/audit.ts`

Log team-related actions:
- `team.created` — New team created
- `team.updated` — Team details changed
- `team.archived` — Team deactivated
- `team.deleted` — Team permanently deleted
- `team.assigned` — Manager assigned to team
- `user.team_changed` — Employee moved between teams
- `bulk.team_assigned` — Multiple employees assigned

## Web Dashboard UI

### Phase 1: Teams Management Page

**File:** `apps/web/src/pages/Teams.tsx`

**Features:**
```tsx
// 1. Header with actions
<PageHeader title="Teams" subtitle="Manage your teams" />

// 2. Team cards grid
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
  {teams.map(team => (
    <TeamCard
      key={team._id}
      team={team}
      onEdit={handleEdit}
      onArchive={handleArchive}
    />
  ))}
</div>

// 3. Create team button (admin only)
<Button onClick={() => setShowCreateModal(true))}>
  <Plus /> Create Team
</Button>

// 4. Team stats summary
<TeamStatsSummary teams={teams} />
```

**TeamCard Component:**
```tsx
function TeamCard({ team, onEdit, onArchive }) {
  return (
    <Card className="border-l-4 rounded-2xl overflow-hidden">
      {/* Team header with color indicator */}
      <div className={`h-2 bg-[${team.color}] flex items-center gap-3 px-4`}>
        <span className="text-white font-semibold">{team.name}</span>
        {team.nameEn && <span className="text-white/70">({team.nameEn})</span>}
        <Badge variant={team.active ? 'success' : 'muted'}>
          {team.active ? 'Active' : 'Archived'}
        </Badge>
      </div>

      {/* Manager info */}
      <div className="p-4 border-b bg-surface-alt">
        <div className="text-sm text-ink-subtle">Manager</div>
        <div className="font-medium">{team.manager?.name ?? 'Unassigned'}</div>
      </div>

      {/* Stats */}
      <div className="p-4 flex justify-around text-center">
        <div>
          <div className="text-2xl font-bold">{team.memberCount}</div>
          <div className="text-xs text-ink-subtle">Members</div>
        </div>
        <div>
          <div className="text-2xl font-bold text-green-600">{team.onTimeToday}</div>
          <div className="text-xs text-ink-subtle">On time</div>
        </div>
        <div>
          <div className="text-2xl font-bold">{team.streakAvg}</div>
          <div className="text-xs text-ink-subtle">Avg streak</div>
        </div>
      </div>

      {/* Actions */}
      <div className="p-4 flex justify-end gap-2 border-t">
        <Button variant="ghost" size="sm" onClick={onEdit}>
          <Edit />
        </Button>
        <Button variant="ghost" size="sm" onClick={onArchive}>
          <Archive />
        </Button>
      </div>
    </Card>
  );
}
```

**Create/Edit Team Modal:**
```tsx
function TeamModal({ team, onClose, onSave }) {
  const [name, setName] = useState(team?.name || '');
  const [nameEn, setNameEn] = useState(team?.nameEn || '');
  const [description, setDescription] = useState(team?.description || '');
  const [managerId, setManagerId] = useState(team?.managerId || '');
  const [color, setColor] = useState(team?.color || colors[0]);

  // Color presets
  const colors = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#6366F1'];

  return (
    <Modal onClose={onClose}>
      <h2>{team ? 'Edit Team' : 'Create Team'}</h2>

      <Field label="Team Name (Arabic) *" value={name} onChange={setName} />
      <Field label="Team Name (English)" value={nameEn} onChange={setNameEn} optional />
      <Field label="Description" value={description} onChange={setDescription} multiline />
      <Field label="Manager" type="select" value={managerId} onChange={setManagerId}>
        {managers.map(m => <option value={m._id}>{m.name}</option>)}
      </Field>

      <Field label="Color">
        <div className="flex gap-2">
          {colors.map(c => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={`w-10 h-10 rounded-full border-2 ${color === c ? 'ring-2 ring-offset-2' : ''}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </Field>

      <div className="flex justify-end gap-3">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button onClick={() => onSave({ name, nameEn, description, managerId, color })}>
          {team ? 'Update' : 'Create'}
        </Button>
      </div>
    </Modal>
  );
}
```

### Phase 2: Update Existing Pages

#### Update Overview Page

**File:** `apps/web/src/pages/Overview.tsx`

```tsx
// Add team filter dropdown
export default function Overview() {
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ['live', selectedTeamId],
    queryFn: () => api<LiveRes>(`/api/dashboard/live${selectedTeamId ? `?teamId=${selectedTeamId}` : ''}`),
    refetchInterval: 15000,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Overview</h1>

      {/* Team filter */}
      <TeamFilter value={selectedTeamId} onChange={setSelectedTeamId} />

      <StatsCards stats={data?.stats} />

      <ActiveEmployees activeList={data?.activeList} />
    </div>
  );
}
```

#### Update Approvals Page

**File:** `apps/web/src/pages/Approvals.tsx`

```tsx
export default function Approvals() {
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ['pending', selectedTeamId],
    queryFn: () => api<{ items: Req[] }>(
      `/api/requests/pending${selectedTeamId ? `?teamId=${selectedTeamId}` : ''}`
    ),
    refetchInterval: 15000,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Pending Approvals</h1>

      {/* Team filter + stats */}
      <div className="flex items-center justify-between">
        <TeamFilter value={selectedTeamId} onChange={setSelectedTeamId} />
        <ApprovalStats items={data?.items} />
      </div>

      {/* Grouped requests by team */}
      <div className="space-y-3">
        {groupByTeam(data?.items).map(([team, requests]) => (
          <TeamRequestGroup key={team._id} team={team} requests={requests} />
        ))}
      </div>
    </div>
  );
}

function TeamRequestGroup({ team, requests }) {
  return (
    <div>
      {/* Team header */}
      <div className={`flex items-center gap-2 mb-3 p-3 rounded-lg bg-surface-alt`}>
        <div className={`w-3 h-3 rounded-full`} style={{ backgroundColor: team.color }} />
        <span className="font-semibold">{team.name}</span>
        <Badge>{requests.length} pending</Badge>
      </div>

      {/* Request cards */}
      {requests.map(r => <RequestCard key={r._id} request={r} />)}
    </div>
  );
}
```

#### Update Leaderboard Page

**File:** `apps/web/src/pages/Leaderboard.tsx` (create if doesn't exist)

```tsx
export default function Leaderboard() {
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [view, setView] = useState<'individual' | 'team'>('individual');

  const { data } = useQuery({
    queryKey: ['leaderboard', view, selectedTeamId],
    queryFn: () => api<LeaderRes>(
      `/api/leaderboard?view=${view}${selectedTeamId ? `&teamId=${selectedTeamId}` : ''}`
    ),
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Leaderboard</h1>

      {/* Filters */}
      <div className="flex items-center gap-4 mb-4">
        <TeamFilter value={selectedTeamId} onChange={setSelectedTeamId} />

        <Toggle
          options={[
            { label: 'Individual', value: 'individual' },
            { label: 'Teams', value: 'team' },
          ]}
          value={view}
          onChange={setView}
        />
      </div>

      {/* Leaderboard content */}
      {view === 'individual' ? (
        <IndividualLeaderboard data={data} selectedTeamId={selectedTeamId} />
      ) : (
        <TeamLeaderboard data={data} />
      )}
    </div>
  );
}
```

#### Update Reports Page

**File:** `apps/web/src/pages/Reports.tsx`

Add team filter to all report generation:
- Team dropdown at top of page
- Filter applies to all report types

### Phase 3: Navigation Updates

**File:** `apps/web/src/pages/DashboardLayout.tsx`

Add Teams page to navigation:

```tsx
const navItems = [
  { label: 'Overview', path: '/' },
  { label: 'Teams', path: '/teams' }, // NEW
  { label: 'Approvals', path: '/approvals' },
  { label: 'Live Status', path: '/live' },
  { label: 'Bulk Invite', path: '/invites' },
  { label: 'Reports', path: '/reports' },
];
```

## Mobile App UI

### Phase 1: My Team Screen

**File:** `apps/mobile/app/my-team.tsx` (NEW)

**Features:**
```tsx
// 1. Team header with info
<ScreenHeader title="My Team" subtitle={team.name} />

// 2. Team color indicator
<div className="w-full h-16 bg-[${team.color}]" />

// 3. Team manager card
<Card>
  <Icon name="user-tie" />
  <div>
    <Text className="font-semibold">Manager</Text>
    <Text className="text-ink-subtle">{team.manager?.name || '—'}</Text>
  </div>
</Card>

// 4. Team members list
<ScrollView>
  {team.members.map(member => (
    <TeamMemberCard key={member._id} member={member} />
  ))}
</ScrollView>

// 5. Team stats
<TeamStatsCard
  memberCount={team.memberCount}
  onTimeToday={team.onTimeToday}
  topPerformers={team.topPerformers}
/>
```

**TeamMemberCard Component:**
```tsx
function TeamMemberCard({ member }) {
  const [showMenu, setShowMenu] = useState(false);

  return (
    <Card className="flex items-center p-4">
      <Avatar name={member.name} />

      <View className="flex-1 ml-3">
        <Text className="font-semibold">{member.name}</Text>
        <Text className="text-sm text-ink-subtle">
          {member.email} • {member.phone || '—'}
        </Text>

        {/* Attendance today */}
        <View className="flex items-center gap-2 mt-2">
          <Icon name={member.checkedIn ? 'check-circle' : 'clock'} />
          <Text className="text-sm">
            {member.checkedIn
              ? `Checked in at ${formatTime(member.checkInAt)}`
              : 'Not checked in yet'}
          </Text>
        </View>
      </View>

      {/* Three-dot menu */}
      {member.userId !== currentUserId && (
        <Pressable onPress={() => setShowMenu(true)}>
          <Icon name="more-horizontal" />
        </Pressable>
      )}
    </Card>

    {/* Quick actions menu */}
    {showMenu && (
      <Menu onClose={() => setShowMenu(false)}>
        <MenuItem icon="message" onPress={handleMessage}>Send Message</MenuItem>
        <MenuItem icon="phone" onPress={handleCall}>Call</MenuItem>
      </Menu>
    )}
  );
}
```

### Phase 2: Update Leaderboard

**File:** `apps/mobile/app/leaderboard.tsx`

Add team badge to each employee row:

```tsx
function LeaderboardRow({ user, rank, showTeam }) {
  return (
    <View className="flex items-center p-4 border-b">
      <Text className="w-8 text-center font-bold text-brand">#{rank}</Text>

      <View className="flex-1 flex-row items-center gap-3">
        <Avatar name={user.name} size="md" />
        <View className="flex-1">
          <Text className="font-semibold">{user.name}</Text>
          <Text className="text-sm text-ink-subtle">
            {user.totalPoints} pts • {user.streakDays} day streak
          </Text>
          {showTeam && user.team && (
            <Text className="text-xs text-brand">• {user.team.name}</Text>
          )}
        </View>
      </View>

      <PointsBadge value={user.totalPoints} />
    </View>
  );
}
```

### Phase 3: Update Profile Screen

**File:** `apps/mobile/app/account-complete.tsx` or create Profile screen

Add team display:

```tsx
<Card>
  <Icon name="users" />
  <View className="flex-1">
    <Text className="text-ink-subtle text-sm">Team</Text>
    <Text className="font-semibold">{user.team?.name || '—'}</Text>
  </View>
</Card>
```

### Phase 4: Update Invite Flow

**File:** `apps/mobile/app/invite-members.tsx`

Team members can see team composition when inviting new members.

No changes needed to invite screen — just display team context elsewhere.

## Shared Types

**File:** `packages/shared/src/index.ts`

```typescript
export const TeamSchema = z.object({
  _id: z.string().optional(),
  name: z.string().min(1).max(50),
  nameEn: z.string().max(50).optional(),
  description: z.string().max(200).optional(),
  managerId: z.string().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/).optional(),
  order: z.number().int().optional(),
  active: z.boolean().default(true),
});

export type Team = z.infer<typeof TeamSchema>;

export const TeamStatsSchema = z.object({
  teamId: z.string(),
  name: z.string(),
  nameEn: z.string().optional(),
  memberCount: z.number(),
  onTimeToday: z.number(),
  absentToday: z.number(),
  activeNow: z.number(),
  avgPoints: z.number(),
  streakAvg: z.number(),
  color: z.string(),
});

export type TeamStats = z.infer<typeof TeamStatsSchema>;

export const TeamMemberSchema = z.object({
  _id: z.string(),
  name: z.string(),
  email: z.string().email(),
  phone: z.string().optional(),
  teamId: z.string().optional(),
  checkedIn: z.boolean().optional(),
  checkedInAt: z.string().datetime().optional(),
  totalPoints: z.number(),
  streakDays: z.number(),
  team: z.object({
    name: z.string(),
    nameEn: z.string().optional(),
    color: z.string(),
  }).optional(),
});

export type TeamMember = z.infer<typeof TeamMemberSchema>;
```

## Database Migration

### Migration Script

**File:** `apps/api/src/scripts/migrations/add-teams.ts`

```javascript
import { connectDb, disconnectDb } from '../config/db.js';
import { Team } from '../models/Team.js';
import { User } from '../models/User.js';
import { logger } from '../config/logger.js';

export async function up() {
  logger.info('Starting teams migration...');

  // Add teamId field to User schema (handled automatically by Mongoose)
  logger.info('teamId field added to User model');

  // Create default team for existing companies
  const companies = await mongoose.connection.db.collection('companies').find({}).toArray();
  for (const company of companies) {
    const existingTeam = await Team.findOne({ companyId: company._id });
    if (!existingTeam) {
      await Team.create({
        companyId: company._id,
        name: 'الفريق العام', // "General Team" in Arabic
        nameEn: 'General Team',
        description: 'Default team for unassigned employees',
        active: true,
        color: '#3B82F6',
        order: 999,
      });
    }
  }

  logger.info(`Created default teams for ${companies.length} companies`);
}

export async function down() {
  // No down migration needed
  logger.info('Teams migration: down (no-op)');
}
```

### Update Seed Script

**File:** `apps/api/src/scripts/seed.ts`

```javascript
// Add teams to seed data

const demoTeams = [
  {
    name: 'المبيعات',
    nameEn: 'Sales',
    description: 'فريق المبيعات والمبيعات',
    color: '#3B82F6',
    order: 1,
  },
  {
    name: 'العمليات',
    nameEn: 'Operations',
    description: 'فريق العمليات واللوجستيكس',
    color: '#10B981',
    order: 2,
  },
  {
    name: 'الموارد البشرية',
    nameEn: 'HR',
    description: 'فريق الموارد البشرية والإدارية',
    color: '#F59E0B',
    order: 3,
  },
];

// After creating company
const createdTeams = await Team.insertMany(
  demoTeams.map(t => ({ ...t, companyId: company._id }))
);

// Assign managers to teams
const salesTeam = createdTeams[0];
const opsTeam = createdTeams[1];
const hrTeam = createdTeams[2];

// Update existing employees with team assignments
await User.updateOne(
  { email: 'noura@availo.demo' },
  { teamId: salesTeam._id }
);

// Assign other employees
await User.updateMany(
  { email: { $in: ['ahmed@availo.demo', 'faisal@availo.demo'] } },
  { teamId: salesTeam._id }
);

await User.updateMany(
  { email: { $in: ['diana@availo.demo'] } },
  { teamId: opsTeam._id }
);

await User.updateMany(
  { email: { $in: ['sara@availo.demo'] } },
  { teamId: hrTeam._id }
);
```

## UI/UX Considerations

### Arabic-First Design

| Element | Arabic | Notes |
|---------|--------|-------|
| "Teams" label | الفرق | Plural |
| "My Team" label | فريقي | "My team" |
| "Create Team" label | إنشاء فريق | "Create team" |
| "Team Members" label | أعضاء الفريق | "Team members" |
| "Manager" label | المدير | "Manager" |
| "Unassigned" label | غير معين | "Unassigned" |

### Color Coding

Use distinct colors for visual identification:
- Sales: `#3B82F6` (Blue)
- Operations: `#10B981` (Green)
- HR: `#F59E0B` (Orange)
- Logistics: `#EF4444` (Red)
- General: `#8B5CF6` (Purple)
- Custom: Color picker for admin

### Empty States

| Screen | Empty State |
|--------|-------------|
| Teams list (admin) | "No teams yet. Create your first team to organize employees." |
| My team (no team) | "You haven't been assigned to a team. Contact your manager." |
| Team with no members | "This team has no members yet. Add employees from Bulk Invite." |

### Responsive Design

**Web:**
- Desktop: 3-column team cards grid
- Tablet: 2-column team cards grid
- Mobile: Single column, full-width team cards

**Mobile:**
- Portrait: Single column member list
- Landscape: 2-column member list (if tablets)

## Performance Considerations

### Database Indexing

```javascript
// Team model indexes
TeamSchema.index({ companyId: 1, active: -1 });
TeamSchema.index({ companyId: 1, order: 1 });
TeamSchema.index({ managerId: 1 }); // For manager's teams list

// User model indexes (new)
UserSchema.index({ companyId: 1, teamId: 1 }); // For team member counts
```

### Query Optimization

- Use `.populate('teamId')` to avoid N+1 queries
- Cache team member counts (store in team document or separate collection)
- Use projection for team member list (select only needed fields)

### WebSocket Events

No new WebSocket events needed. Teams is a display filter, not a real-time event.

## Security & Permissions

| Action | Who Can Do |
|---------|-------------|
| Create team | Admin only |
| Edit team | Admin, Team Manager |
| Delete/Archive team | Admin only |
| Assign manager to team | Admin only |
| Assign employee to team | Admin, Team Manager |
| View team members | Manager, Admin, Team Manager |
| View team stats | Manager, Admin |
| Filter by team | Manager, Admin (all views) |
| View own team | All users |

## Testing Checklist

### Backend

- [ ] Team model created with all required fields
- [ ] User model updated with teamId field
- [ ] GET /api/teams returns all teams
- [ ] POST /api/teams creates team with validation
- [ ] PATCH /api/teams/:id updates team
- [ ] DELETE /api/teams/:id archives team (soft delete)
- [ ] Cannot delete team with active members
- [ ] Manager can only update their assigned teams
- [ ] GET /api/teams/:id/members returns members with attendance
- [ ] GET /api/teams/stats returns aggregated data
- [ ] Audit logging works for all team actions

### Web Dashboard

- [ ] Teams page displays all teams
- [ ] Create team modal works
- [ ] Edit team modal works
- [ ] Archive team works with confirmation
- [ ] Team cards show correct member counts
- [ ] Team cards show manager name
- [ ] Team colors display correctly
- [ ] Overview page has team filter dropdown
- [ ] Overview stats update when team selected
- [ ] Approvals page has team filter
- [ ] Approvals group by team
- [ ] Leaderboard has team filter
- [ ] Individual view shows team badge
- [ ] Reports have team filter
- [ ] Team filter persists across navigation

### Mobile App

- [ ] My Team screen displays team info
- [ ] Team members list shows all members
- [ ] Team manager displays correctly
- [ ] Team stats display correctly
- [ ] Leaderboard shows team badge
- [ ] Profile screen shows team name
- [ ] Arabic labels display correctly
- [ ] Colors display correctly (RTL/LTR)
- [ ] Empty states show for no team
- [ ] Quick actions menu works

### Integration

- [ ] Dashboard API respects teamId filter
- [ ] Approvals API respects teamId filter
- [ ] Leaderboard API respects teamId filter
- [ ] Reports API respects teamId filter
- [ ] Bulk invite can assign team
- [ ] Seed script creates teams
- [ ] Migration script runs successfully

### Edge Cases

- [ ] Team manager deleted → Team reverts to admin ownership
- [ ] All team members removed → Team can be deleted
- [ ] Employee's team deleted → employee shows as unassigned
- [ ] Team archived → Still shows in team selection (marked inactive)
- [ ] Multiple teams filtered → Stats and lists update correctly
- [ ] No team selected → Shows company-wide data
- [ ] Manager reassigned → Previous manager loses access

## Implementation Order

### Sprint 1: Foundation
1. Create Team model
2. Update User model (add teamId)
3. Create migration script
4. Update seed script
5. Add shared types
6. Run typecheck

### Sprint 2: Backend API
1. Create teams routes file
2. Implement GET /api/teams
3. Implement POST /api/teams
4. Implement PATCH /api/teams/:id
5. Implement DELETE /api/teams/:id
6. Implement GET /api/teams/:id/members
7. Implement GET /api/teams/stats
8. Update dashboard API
9. Update approvals API
10. Update leaderboard API
11. Update reports API
12. Add audit logging
13. Test all endpoints

### Sprint 3: Web UI - Management
1. Create Teams page
2. Create TeamCard component
3. Create TeamModal component
4. Create TeamStats component
5. Create TeamFilter component
6. Update navigation
7. Add TeamFilter to Overview
8. Test teams management flow

### Sprint 4: Web UI - Integration
1. Update Approvals page
2. Update Leaderboard page (create team view)
3. Update Reports page
4. Update Live Status page
5. Test all integrations
6. Polish UI

### Sprint 5: Mobile UI
1. Create My Team screen
2. Update Leaderboard (add team badge)
3. Update Profile screen
4. Update strings.ts (Arabic translations)
5. Test mobile flows
6. Polish mobile UX

## Estimated Effort

| Phase | Story Points |
|--------|--------------|
| Sprint 1: Foundation | 8 |
| Sprint 2: Backend API | 15 |
| Sprint 3: Web UI - Management | 13 |
| Sprint 4: Web UI - Integration | 10 |
| Sprint 5: Mobile UI | 12 |
| **Total** | **58** |

**Duration:** ~4-5 sprints (6-8 weeks with 1 mobile dev, 2 backend, 1 web frontend, 1 designer)

## Success Criteria

### Minimal Viable Product (MVP)
- Admin can create teams
- Employees can be assigned to teams
- Dashboard shows stats by team
- Approvals can be filtered by team
- Leaderboard shows team badges
- Mobile shows user's team

### Success Criteria
- Full team CRUD operations
- Team stats and analytics
- Team comparison in reports
- Seamless integration across all views
- Arabic localization complete
- Mobile and web parity

---

**Last Updated:** 2026-04-28
