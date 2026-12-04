/**
 * 站点配置。新增栏目时在这里加一项即可。
 *
 * dirs 是相对仓库根目录的路径：{ cn, en }。
 * kind: 'yearly' 表示文件名是年份（如 1990.md），页面按年份排序、生成上下篇。
 */
export const site = {
  title: {
    cn: '巴菲特档案',
    en: 'Warren Buffett Archive',
  },
  description: {
    cn: '伯克希尔·哈撒韦致股东信，1977–2024',
    en: "Berkshire Hathaway shareholder letters, 1977–2024",
  },
  defaultLang: 'cn',
  langs: ['cn', 'en'],
  sections: [
    {
      id: 'letters',
      kind: 'yearly',
      title: {
        cn: '致股东信',
        en: 'Shareholder Letters',
      },
      intro: {
        cn: '沃伦·巴菲特自 1977 年起每年写给伯克希尔·哈撒韦股东的信。',
        en: 'Warren Buffett’s annual letters to Berkshire Hathaway shareholders, starting in 1977.',
      },
      dirs: {
        cn: 'cn',
        en: 'en',
      },
    },
  ],
};

export default site;
