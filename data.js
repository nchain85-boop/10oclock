/* The salon: looks, people, hours and every word on the site. Times are minutes after midnight, UK time. */
const LOOKS = {
  solid: { zh: '纯色', en: 'One colour', price: 32, mins: 60, say: { zh: '一种颜色涂满，最耐看。', en: 'A single gel colour, edge to edge.' } },
  french: { zh: '法式', en: 'French', price: 38, mins: 75, say: { zh: '裸色打底，指尖一道白边。', en: 'Nude base with a clean white tip.' } },
  aura: { zh: '晕染', en: 'Aura', price: 42, mins: 90, say: { zh: '中间一团红晕，向外慢慢化开。', en: 'A soft glow of colour in the middle of each nail.' } },
  cateye: { zh: '猫眼', en: 'Cat eye', price: 42, mins: 90, say: { zh: '用磁铁吸出一道会动的光。', en: 'A magnet pulls a band of light that moves as you do.' } },
  chrome: { zh: '镜面', en: 'Chrome', price: 45, mins: 90, say: { zh: '磨上一层银粉，亮得像镜子。', en: 'Buffed with silver powder until it mirrors.' } },
  gem: { zh: '贴钻', en: 'Stones', price: 52, mins: 120, say: { zh: '奶白底，三个指甲贴小钻。', en: 'Milky base, with small stones on three nails.' } }
};
const EXTRAS = {
  removal: { zh: '卸旧甲', en: 'Remove old gel', price: 8, mins: 30 },
  care: { zh: '手部护理', en: 'Hand treatment', price: 15, mins: 30 }
};
/* off: days not worked, 0 = Sunday */
const PEOPLE = {
  man: { zh: '小满', en: 'Man', off: [2], say: { zh: '擅长猫眼和镜面', en: 'Cat eye and chrome' } },
  tao: { zh: '阿桃', en: 'Tao', off: [4], say: { zh: '擅长晕染和手绘', en: 'Aura and hand painting' } },
  jo: { zh: 'Jo', en: 'Jo', off: [0, 5], say: { zh: '擅长法式和短甲', en: 'French and short nails' } }
};
const OPEN = 600, SHUT = 1140, CLOSED_DAY = 1, STEP = 30, DAYS_AHEAD = 21, NOTICE = 60;
const HOLIDAYS = ['12-25', '12-26', '01-01'];
const TEXT = {
  title: { zh: '十点美甲预约', en: "Ten O'Clock nail booking" },
  concept: { zh: '概念作品：十点是虚构的美甲店，预约不会真的生效。', en: "Concept site: Ten O'Clock is an invented salon, so bookings aren't real." },
  skip: { zh: '跳到预约', en: 'Skip to booking' }, lang: { zh: 'English', en: '中文' }, owner: { zh: '店主日程', en: "Owner's diary" }, shop: { zh: '返回预约页', en: 'Back to booking' },
  hero: { zh: '你几点有空？', en: 'What time suits you?' }, soonest: { zh: '最早可约', en: 'Next free times' },
  heroP: { zh: '周二到周日，早上十点到晚上七点。', en: 'Tuesday to Sunday, ten until seven.' },
  look: { zh: '想做哪一款', en: 'Pick a look' }, extras: { zh: '要不要加这些', en: 'Add anything?' }, person: { zh: '找谁做', en: 'Who with?' }, anyone: { zh: '谁都可以', en: 'Anyone' }, anyoneP: { zh: '空位最多', en: 'Most free times' },
  when: { zh: '哪天几点', en: 'Day and time' }, uk: { zh: '显示的是英国时间', en: 'Times are UK time' },
  morning: { zh: '上午', en: 'Morning' }, afternoon: { zh: '下午', en: 'Afternoon' }, evening: { zh: '傍晚', en: 'Early evening' },
  closed: { zh: '休息', en: 'Closed' }, full: { zh: '约满', en: 'Full' }, today: { zh: '今天', en: 'Today' }, tomorrow: { zh: '明天', en: 'Tomorrow' }, free: { zh: '{n}个空位', en: '{n} free' }, free1: { zh: '1个空位', en: '1 free' },
  taken: { zh: '已约', en: 'taken' }, noTimes: { zh: '这天排不下这么长的项目。换一天，或者选“谁都可以”。', en: "Nothing long enough is left that day. Try another day, or choose Anyone." }, dayOff: { zh: '{p}这天休息。', en: "{p} doesn't work that day." },
  lost: { zh: '项目时间变长了，{t}放不下，请重新选时间。', en: "That's a longer appointment now and {t} no longer fits. Please pick another time." },
  you: { zh: '你的联系方式', en: 'Your details' }, name: { zh: '名字', en: 'Name' }, phone: { zh: '英国手机号', en: 'UK mobile number' }, phoneP: { zh: '临时有变动时联系你', en: 'Only used if something changes' }, note: { zh: '备注（可不填）', en: 'Note (optional)' }, noteP: { zh: '例如过敏、指甲断了', en: 'Allergies, a broken nail' },
  eName: { zh: '请填写名字', en: 'Enter your name' }, ePhone: { zh: '请填写11位英国手机号，例如 07700 900123', en: 'Enter an 11-digit UK mobile, like 07700 900123' }, eTime: { zh: '请先选一个时间', en: 'Pick a time first' },
  book: { zh: '确认预约', en: 'Book it' }, move: { zh: '改到这个时间', en: 'Move to this time' }, pick: { zh: '选个时间', en: 'Pick a time' }, saving: { zh: '正在预约', en: 'Booking' },
  mins: { zh: '{n}分钟', en: '{n} min' }, pay: { zh: '到店付款', en: 'Pay at the salon' }, with: { zh: '{p}', en: 'with {p}' }, total: { zh: '合计', en: 'Total' },
  done: { zh: '约好了', en: "You're booked" }, moved: { zh: '已改期', en: 'Your time has moved' }, doneP: { zh: '提前24小时以上，可以改期或取消。', en: 'Move or cancel up to 24 hours before.' }, demo: { zh: '这是演示，没有人会收到这个预约。', en: 'This is a demo, so nobody has received this booking.' },
  cal: { zh: '加到日历', en: 'Add to calendar' }, change: { zh: '改时间', en: 'Change time' }, cancel: { zh: '取消预约', en: 'Cancel booking' }, sure: { zh: '确定取消这个预约吗？', en: 'Cancel this appointment?' }, yes: { zh: '确定取消', en: 'Yes, cancel it' }, no: { zh: '保留', en: 'Keep it' }, late: { zh: '离开始不到24小时，请打电话给店里。', en: "It's less than 24 hours away, so please ring the salon." }, cancelled: { zh: '预约已取消，时间已放出来', en: 'Cancelled. That time is free again.' },
  again: { zh: '再约一个', en: 'Book another' }, mine: { zh: '我的预约', en: 'My booking' }, moving: { zh: '正在改期，原来是{t}。', en: 'Moving your appointment from {t}.' }, stop: { zh: '不改了', en: 'Keep the old time' },
  clash: { zh: '这个时间刚刚被约走了，请换一个。', en: 'Someone has just taken that time. Please pick another.' },
  ownerP: { zh: '店主看到的一天。点空白处可以锁住半小时，再点一下放开。', en: 'What the owner sees. Tap a gap to block half an hour, and tap again to free it.' }, bookings: { zh: '预约', en: 'Bookings' }, hours: { zh: '已排工时', en: 'Hours booked' }, takings: { zh: '预计收入', en: 'Expected takings' }, blocked: { zh: '锁住', en: 'Blocked' }, new: { zh: '网站预约', en: 'Online' }, prev: { zh: '前一天', en: 'Previous day' }, next: { zh: '后一天', en: 'Next day' }, off: { zh: '休息', en: 'Off' }, sample: { zh: '其他客人是示例数据。', en: 'Other customers are sample data.' },
  block: { zh: '锁住{p} {t}', en: 'Block {t} for {p}' }, unblock: { zh: '放开{p} {t}', en: 'Free {t} for {p}' },
  credit: { zh: '概念作品。设计与开发：Tidewright。指甲图片为三维渲染。', en: 'A concept by Tidewright. The nails are 3D renders.' }, reset: { zh: '重置演示', en: 'Reset the demo' }, resetDone: { zh: '演示已重置', en: 'Demo reset' }
};
const GUESTS = [['林小姐', 'Lin'], ['周小姐', 'Zhou'], ['Amy', 'Amy'], ['陈太太', 'Mrs Chen'], ['Priya', 'Priya'], ['吴小姐', 'Wu'], ['Beth', 'Beth'], ['何小姐', 'Helen'], ['Sofia', 'Sofia'], ['唐小姐', 'Tang']];
