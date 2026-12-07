import * as Notifications from 'expo-notifications';

import { openSheet } from '@/lib/sheet/sheet-store';

import { askForEveningReminder, countVisit } from '../evening-ask';

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
}));
jest.mock('@/lib/sheet/sheet-store', () => ({ openSheet: jest.fn() }));

const evening = new Date(2026, 11, 8, 20, 0);
const morning = new Date(2026, 11, 8, 9, 0);
let user = 0;
let id = '';

const permission = (granted: boolean, canAskAgain = true) =>
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted, canAskAgain } as never);

beforeEach(() => {
  jest.clearAllMocks();
  id = `user-${++user}`;
  permission(false);
});

describe('countVisit', () => {
  it('skips the first visit and is due from the second, in the evening', () => {
    expect(countVisit(id, evening)).toBe(false);
    expect(countVisit(id, evening)).toBe(true);
  });

  it('waits for the evening', () => {
    countVisit(id, morning);
    expect(countVisit(id, morning)).toBe(false);
    expect(countVisit(id, evening)).toBe(true);
  });

  it('is never due again once asked', async () => {
    countVisit(id, evening);
    await askForEveningReminder(id, '9:00 pm');
    expect(countVisit(id, evening)).toBe(false);
  });
});

describe('askForEveningReminder', () => {
  it("shows Moni's sheet with the reminder time, then Android's prompt on Yes", async () => {
    jest.mocked(openSheet).mockResolvedValue(true);

    await askForEveningReminder(id, '9:00 pm');

    expect(openSheet).toHaveBeenCalledWith({
      kind: 'confirm',
      title: 'Remind you at 9:00 pm?',
      message: "Moni sends today's spending at this time.",
      confirmLabel: 'Yes',
      cancelLabel: 'Not now',
    });
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it("never shows Android's prompt after Not now", async () => {
    jest.mocked(openSheet).mockResolvedValue(null);

    await askForEveningReminder(id, '9:00 pm');

    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('shows nothing when notifications are already allowed or Android will not ask again', async () => {
    permission(true);
    await askForEveningReminder(id, '9:00 pm');
    permission(false, false);
    await askForEveningReminder(`${id}-b`, '9:00 pm');

    expect(openSheet).not.toHaveBeenCalled();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});
