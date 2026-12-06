export const LEAD_WORK = {
  standup: { seconds: 5, gatherTimeout: 7, walkSpeed: 155, deadline: 65, kpi: 20, relief: 32 },
};

export const MEETING_AREA = { x: 710, y: 536, r: 27 };
const MEETING_SEATS = [[655, 516], [710, 473], [765, 516]];
const GRID = 16;

export function isLeadWork(task) {
  return task?.type === 'standup';
}

export function leadWorkStatus(task, meeting) {
  if (!isLeadWork(task) || task.mess) return null;
  if (meeting?.task !== task) return { text: '待召集', progress: 0 };
  if (meeting.phase === 'gather') return { text: '同事集合中', progress: 0 };
  return { text: `站立會議中 ${Math.ceil(meeting.duration - meeting.elapsed)}s`, progress: meeting.elapsed / meeting.duration };
}

// Follow the office collision grid. The first short segment can leave a coworker's chair footprint.
function routeToSeat(game, origin, seat) {
  const free = ([x, y]) => !game.blocked(x, y);
  const cells = ([x, y]) => {
    const cx = Math.round(x / GRID), cy = Math.round(y / GRID);
    const nearby = [];
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) nearby.push([(cx + dx) * GRID, (cy + dy) * GRID]);
    }
    return nearby.filter(free).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y));
  };
  const [start] = cells(origin);
  const [goal] = cells(seat);
  if (!start || !goal || !free(seat)) return null;
  const queue = [start];
  const parents = new Map([[String(start), null]]);
  for (let i = 0; i < queue.length; i++) {
    const point = queue[i];
    if (String(point) === String(goal)) {
      const path = [seat];
      for (let p = point; p; p = parents.get(String(p))) path.push(p);
      return path.reverse();
    }
    for (const [dx, dy] of [[GRID, 0], [-GRID, 0], [0, GRID], [0, -GRID]]) {
      const next = [point[0] + dx, point[1] + dy];
      if (parents.has(String(next)) || !free(next) || !free([point[0] + dx / 2, point[1] + dy / 2])) continue;
      parents.set(String(next), point);
      queue.push(next);
    }
  }
  return null;
}

export class LeadWork {
  constructor(game) {
    this.game = game;
    this.meeting = null;
    this.walkers = new Map();
  }

  interact(task) {
    this.meeting = { task, phase: 'gather', elapsed: 0, duration: LEAD_WORK.standup.seconds, attendees: [] };
    for (const [index, coworker] of this.game.coworkers.entries()) {
      if (coworker.remote || coworker.out > 0) continue;
      const returning = this.walkers.get(coworker);
      const origin = returning?.origin ?? [coworker.x, coworker.y];
      const current = [coworker.x, coworker.y];
      const exit = this.game.blocked(...current) ? [coworker.hx, coworker.hy] : current;
      const path = routeToSeat(this.game, exit, MEETING_SEATS[index]);
      if (!path) continue;
      if (exit !== current) path.unshift(exit);
      this.walkers.set(coworker, { origin, path, index: 0, returnPrefix: returning?.path.slice(returning.index) ?? [origin] });
      coworker.working = undefined;
      this.meeting.attendees.push(coworker);
    }
  }

  stopMeeting() {
    if (!this.meeting) return;
    for (const coworker of this.meeting.attendees) {
      const route = this.walkers.get(coworker);
      if (!route) continue;
      route.path = [...route.path.slice(0, route.index).reverse(), ...route.returnPrefix];
      route.index = 0;
      route.returning = true;
    }
    this.meeting = null;
  }

  update(dt) {
    const game = this.game;
    const meeting = this.meeting;
    if (meeting && (meeting.task.mess || meeting.task.timeLeft <= dt || !game.tasks.includes(meeting.task))) this.stopMeeting();
    for (const [coworker, route] of this.walkers) {
      if (coworker.remote) { this.walkers.delete(coworker); continue; }
      let remaining = LEAD_WORK.standup.walkSpeed * dt;
      while (remaining > 0 && route.index < route.path.length) {
        const [x, y] = route.path[route.index];
        const dx = x - coworker.x, dy = y - coworker.y;
        const distance = Math.hypot(dx, dy);
        if (distance <= remaining) {
          coworker.x = x;
          coworker.y = y;
          remaining -= distance;
          route.index++;
        } else {
          coworker.x += dx / distance * remaining;
          coworker.y += dy / distance * remaining;
          remaining = 0;
        }
      }
      coworker.moving = route.index < route.path.length;
      if (route.returning && !coworker.moving) this.walkers.delete(coworker);
    }
    if (!this.meeting) return;
    meeting.elapsed += dt;
    if (meeting.phase === 'gather') {
      if (meeting.elapsed >= LEAD_WORK.standup.gatherTimeout || meeting.attendees.every(c => c.remote || !c.moving)) {
        meeting.phase = 'meeting';
        meeting.elapsed = 0;
      }
    } else if (meeting.elapsed >= meeting.duration) {
      this.stopMeeting();
      game.advance(meeting.task, game.needHits(meeting.task));
    }
  }
}
