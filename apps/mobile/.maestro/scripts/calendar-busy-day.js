// The busy day for flows/budget/calendar.yaml, from today so the flow never goes stale. The full seed
// moves its sample so that 14 Oct lands on today in Kuala Lumpur, and the sample's 10 Oct, four days
// earlier, has more payments than the day card shows. That day can fall in last month.
var DAY = 24 * 60 * 60 * 1000;
var KL_OFFSET = 8 * 60 * 60 * 1000;
var today = new Date(Date.now() + KL_OFFSET);
var busy = new Date(today.getTime() - 4 * DAY);
function month(date) {
  var m = date.getUTCMonth() + 1;
  return date.getUTCFullYear() + '-' + (m < 10 ? '0' + m : m);
}
output.busyDay = String(busy.getUTCDate());
output.busyMonth = month(busy);
output.busyInLastMonth = month(busy) !== month(today);
