export type Lang = 'zh' | 'en';

export const translations: Record<Lang, Record<string, string>> = {
  zh: {
    // Stats
    'stats.artworks': '作品',
    'stats.artists': '艺术家',
    'stats.countries': '国家',

    // MapHome
    'header.browse': '浏览作品',
    'header.upload': '上传作品',
    'header.mapHome': '地图首页',
    'drag.dropHint': '拖放图片以添加',

    // ArtworkDrawer
    'drawer.detail': '作品详情',
    'drawer.title': '标题',
    'drawer.type': '类型',
    'drawer.year': '年份',
    'drawer.note': '备注',
    'drawer.untitled': '未命名',
    'drawer.notePlaceholder': '备注...',
    'drawer.cancel': '取消',
    'drawer.save': '保存修改',
    'drawer.saving': '保存中...',
    'drawer.clickFullscreen': '点击查看全屏',
    'drawer.prev': '上一张',
    'drawer.next': '下一张',
    'drawer.delete': '删除作品',
    'drawer.favorite': '收藏作品',
    'drawer.unfavorite': '取消收藏',
    'drawer.artist': '艺术家',
    'drawer.artistPlaceholder': '艺术家姓名',
    'drawer.editArtist': '编辑艺术家姓名',
    'drawer.saveImage': '图片另存为',
    'drawer.openFileLocation': '打开图片所在位置',
    'artist.delete': '删除艺术家',
    'artist.deleteWarn': '删除艺术家将同时删除其所有作品，此操作不可撤销。确定继续吗？',
    'artist.editTitle': '编辑艺术家',
    'artist.editName': '姓名',
    'artist.editNationality': '国籍',
    'artist.editBirthYear': '出生年份',
    'artist.editDeathYear': '逝世年份',
    'artist.editBio': '简介',

    // UploadDrawer
    'upload.title': '上传作品',
    'upload.artist': '艺术家',
    'upload.artistRequired': '艺术家 *',
    'upload.artistPlaceholder': '艺术家姓名',
    'upload.country': '国家',
    'upload.countryPlaceholder': '例如：日本',
    'upload.tags': '标签',
    'upload.tagsPlaceholder': '抽象、现代、油画',
    'upload.notePlaceholder': '关于此作品的备注...',
    'upload.saveAll': '全部保存',
    'upload.validation': '所有作品都必须填写艺术家姓名。',

    // ArtistGallery
    'artist.loading': '加载中...',
    'artist.export': '导出',
    'artist.noArtworks': '此分类暂无作品。',
    'artist.changeAvatar': '点击更换头像',
    'artist.viewWorks': '查看全部作品',
    'artist.present': 'Present',

    // AllArtworks
    'all.refresh': '刷新作品列表',
    'all.title': '全部作品',
    'all.count': '件',
    'all.searchPlaceholder': '搜索作品标题、艺术家...',
    'all.loading': '加载中...',
    'all.empty': '此分类暂无作品。',
    'all.noResults': '未找到匹配的作品。',

    // SearchBar
    'search.placeholder': '搜索艺术家、国家、作品...',
    'search.unknown': '未知',
    'search.artworks': '件作品',

    // WorldMap
    'map.artists': '位艺术家',
    'map.zoomIn': '放大',
    'map.zoomOut': '缩小',
    'map.reset': '重置',

    // ThemeToggle
    'theme.dark': '切换暗色模式',
    'theme.light': '切换亮色模式',

    // TitleBar
    'titlebar.minimize': '最小化',
    'titlebar.pinOn': '置顶窗口',
    'titlebar.pinOff': '取消置顶',
    'titlebar.maximize': '最大化',
    'titlebar.restore': '还原',
    'titlebar.close': '关闭',

    // TitleBar menu
    'menu.export': '导出数据',
    'menu.import': '导入数据',
    'menu.openFolder': '打开数据目录',
    'menu.exportSuccess': '数据已导出',
    'menu.importSuccess': '数据已导入，请重启应用以生效',
    'menu.importConfirm': '导入将覆盖当前所有数据，确定继续？',
    'menu.importInvalid': '无效的备份文件夹：未找到数据库文件',

    // Language toggle
    'lang.switch': 'EN',

    // Category labels
    'category.All': '全部',
    'category.Photography': '摄影',
    'category.Painting': '绘画',
    'category.Sculpture': '雕塑',
    'category.Installation': '装置',
    'category.Architecture': '建筑',
    'category.Other': '其他',
    'category.Favorites': '收藏',

    // Sort labels
    'sort.recent': '最近添加',
    'sort.time_desc': '年份 ↓',
    'sort.time_asc': '年份 ↑',

    // Category management
    'category.manage': '管理分类',
    'category.add': '添加',
    'category.addPlaceholder': '新分类名称',
  },

  en: {
    'stats.artworks': 'Artworks',
    'stats.artists': 'Artists',
    'stats.countries': 'Countries',

    'header.browse': 'Browse artworks',
    'header.upload': 'Upload artworks',
    'header.mapHome': 'Map Home',
    'drag.dropHint': 'Drop images to add',

    'drawer.detail': 'Artwork Detail',
    'drawer.title': 'Title',
    'drawer.type': 'Type',
    'drawer.year': 'Year',
    'drawer.note': 'Note',
    'drawer.untitled': 'Untitled',
    'drawer.notePlaceholder': 'Notes...',
    'drawer.cancel': 'Cancel',
    'drawer.save': 'Save',
    'drawer.saving': 'Saving...',
    'drawer.clickFullscreen': 'Click to view fullscreen',
    'drawer.prev': 'Previous',
    'drawer.next': 'Next',
    'drawer.delete': 'Delete artwork',
    'drawer.favorite': 'Add to favorites',
    'drawer.unfavorite': 'Remove from favorites',
    'drawer.artist': 'Artist',
    'drawer.artistPlaceholder': 'Artist name',
    'drawer.editArtist': 'Edit artist name',
    'drawer.saveImage': 'Save Image As',
    'drawer.openFileLocation': 'Open File Location',
    'artist.delete': 'Delete artist',
    'artist.deleteWarn': 'This will permanently delete the artist and all their artworks. This action cannot be undone. Continue?',
    'artist.editTitle': 'Edit Artist',
    'artist.editName': 'Name',
    'artist.editNationality': 'Nationality',
    'artist.editBirthYear': 'Birth Year',
    'artist.editDeathYear': 'Death Year',
    'artist.editBio': 'Biography',

    'upload.title': 'Upload Artworks',
    'upload.artist': 'Artist',
    'upload.artistRequired': 'Artist *',
    'upload.artistPlaceholder': 'Artist name',
    'upload.country': 'Country',
    'upload.countryPlaceholder': 'e.g. Japan',
    'upload.tags': 'Tags',
    'upload.tagsPlaceholder': 'abstract, modern, oil',
    'upload.notePlaceholder': 'Notes about this artwork...',
    'upload.saveAll': 'Save All',
    'upload.validation': 'All artworks must have an artist name.',

    'artist.loading': 'Loading...',
    'artist.export': 'Export',
    'artist.noArtworks': 'No artworks in this category.',
    'artist.changeAvatar': 'Click to change avatar',
    'artist.viewWorks': 'View all works',
    'artist.present': 'Present',

    'all.refresh': 'Refresh artworks',
    'all.title': 'All Artworks',
    'all.count': '',
    'all.searchPlaceholder': 'Search artwork title, artist...',
    'all.loading': 'Loading...',
    'all.empty': 'No artworks in this category.',
    'all.noResults': 'No matching artworks found.',

    'search.placeholder': 'Search artists, countries, artworks...',
    'search.unknown': 'Unknown',
    'search.artworks': 'artworks',

    'map.artists': 'artists',
    'map.zoomIn': 'Zoom In',
    'map.zoomOut': 'Zoom Out',
    'map.reset': 'Reset',

    'theme.dark': 'Switch to dark mode',
    'theme.light': 'Switch to light mode',

    'titlebar.minimize': 'Minimize',
    'titlebar.pinOn': 'Always on top',
    'titlebar.pinOff': 'Cancel always on top',
    'titlebar.maximize': 'Maximize',
    'titlebar.restore': 'Restore',
    'titlebar.close': 'Close',

    // TitleBar menu
    'menu.export': 'Export Data',
    'menu.import': 'Import Data',
    'menu.openFolder': 'Open Data Folder',
    'menu.exportSuccess': 'Data exported',
    'menu.importSuccess': 'Data imported, please restart the app',
    'menu.importConfirm': 'This will overwrite all current data. Continue?',
    'menu.importInvalid': 'Invalid backup folder: no database file found',

    'lang.switch': '中',

    'category.All': 'All',
    'category.Photography': 'Photo',
    'category.Painting': 'Painting',
    'category.Sculpture': 'Sculpture',
    'category.Installation': 'Installation',
    'category.Architecture': 'Architecture',
    'category.Other': 'Other',
    'category.Favorites': 'Favorites',

    'sort.recent': 'Recent',
    'sort.time_desc': 'Year ↓',
    'sort.time_asc': 'Year ↑',

    // Category management
    'category.manage': 'Manage Categories',
    'category.add': 'Add',
    'category.addPlaceholder': 'New category name',
  },
};
