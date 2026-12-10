/* ═══ Platform detection ═══ */
var IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform);
var MOD_KEY = IS_MAC ? '⌘' : 'Ctrl';
function modMatch(e) {
  return IS_MAC ? e.metaKey : e.ctrlKey;
}

/* ═══ Default Data ═══ */
var DEFAULT_POSTS = [
  {
    id: 1,
    date: '2025-04-15',
    tags: ['C++', '系统编程'],
    draft: false,
    color: '#e74c3c',
    series: 's1',
    seriesOrder: 1,
    pinned: true,
    title: 'C++ 智能指针与内存管理最佳实践',
    blocks: [
      { type: 'h2', content: '为什么需要智能指针？' },
      {
        type: 'p',
        content:
          '裸指针容易导致内存泄漏、悬垂指针和重复释放。C++11 引入的智能指针通过 RAII 机制自动管理资源生命周期。',
      },
      { type: 'h2', content: '三种智能指针对比' },
      {
        type: 'table',
        rows: [
          ['类型', '所有权', '使用场景'],
          ['unique_ptr', '独占', '单一所有者'],
          ['shared_ptr', '共享', '多处引用'],
          ['weak_ptr', '不拥有', '打破循环引用'],
        ],
      },
      { type: 'h2', content: '代码示例' },
      {
        type: 'code',
        lang: 'cpp',
        content:
          '#include <memory>\n\nclass Widget {\npublic:\n    Widget(int v) : value(v) {}\n    int value;\n};\n\nint main() {\n    // unique_ptr 独占所有权\n    auto p1 = std::make_unique<Widget>(42);\n    \n    // shared_ptr 引用计数\n    auto p2 = std::make_shared<Widget>(100);\n    auto p3 = p2; // 引用计数 = 2\n    \n    return 0;\n}',
      },
      { type: 'h2', content: '内存管理流程' },
      {
        type: 'mermaid',
        content:
          'graph TD\n  A[分配内存] --> B{选择智能指针}\n  B -->|独占| C[unique_ptr]\n  B -->|共享| D[shared_ptr]\n  C --> E[作用域结束自动释放]\n  D --> F[引用计数归零时释放]\n  F --> G{循环引用?}\n  G -->|是| H[使用 weak_ptr 打破]\n  G -->|否| E',
      },
    ],
  },
  {
    id: 2,
    date: '2025-03-28',
    tags: ['Python', '数据科学'],
    draft: false,
    color: '#2980b9',
    series: 's2',
    seriesOrder: 1,
    pinned: false,
    title: 'Python 异步编程：从回调到协程',
    blocks: [
      { type: 'h2', content: '异步编程演进' },
      {
        type: 'p',
        content: '从回调地狱到 async/await，Python 异步编程越来越优雅。理解事件循环是掌握协程的关键。',
      },
      { type: 'h2', content: '协程示例' },
      {
        type: 'code',
        lang: 'python',
        content:
          'import asyncio\n\nasync def fetch(url):\n    print(f"Fetching {url}")\n    await asyncio.sleep(1)  # 模拟 I/O\n    return f"Data from {url}"\n\nasync def main():\n    tasks = [fetch(f"api/{i}") for i in range(3)]\n    results = await asyncio.gather(*tasks)\n    print(results)\n\nasyncio.run(main())',
      },
      { type: 'h2', content: '性能对比' },
      {
        type: 'table',
        rows: [
          ['方式', '3个请求耗时', '并发能力'],
          ['同步阻塞', '3秒', '无'],
          ['多线程', '1秒+开销', '受GIL限制'],
          ['协程', '1秒', '高'],
        ],
      },
      { type: 'h2', content: '事件循环原理' },
      {
        type: 'mermaid',
        content:
          'sequenceDiagram\n  participant M as main()\n  participant E as Event Loop\n  participant T as Task\n  M->>E: asyncio.run(main())\n  E->>T: 创建 Task\n  T->>E: await 异步操作\n  E->>E: 切换到其他 Task\n  E->>T: I/O 完成，恢复执行\n  T->>E: 返回结果',
      },
    ],
  },
  {
    id: 3,
    date: '2025-03-10',
    tags: ['Go', '后端开发'],
    draft: false,
    color: '#27ae60',
    series: 's1',
    seriesOrder: 2,
    pinned: false,
    title: 'Go 并发模式：Channel 与 Goroutine',
    blocks: [
      { type: 'h2', content: 'Go 并发哲学' },
      {
        type: 'p',
        content:
          '"Do not communicate by sharing memory; instead, share memory by communicating." —— Rob Pike',
      },
      { type: 'h2', content: 'Worker Pool 模式' },
      {
        type: 'code',
        lang: 'go',
        content:
          'package main\n\nfunc worker(id int, jobs <-chan int, results chan<- int) {\n    for j := range jobs {\n        results <- j * 2\n    }\n}\n\nfunc main() {\n    jobs := make(chan int, 100)\n    results := make(chan int, 100)\n    \n    // 启动 3 个 worker\n    for w := 1; w <= 3; w++ {\n        go worker(w, jobs, results)\n    }\n    \n    for j := 1; j <= 5; j++ { jobs <- j }\n    close(jobs)\n    \n    for r := 1; r <= 5; r++ {\n        println(<-results)\n    }\n}',
      },
      { type: 'h2', content: '并发模式对比' },
      {
        type: 'table',
        rows: [
          ['模式', '适用场景', '特点'],
          ['Worker Pool', '任务队列', '限制并发数'],
          ['Fan-out', '任务分发', '并行处理'],
          ['Pipeline', '数据处理链', '阶段解耦'],
        ],
      },
      { type: 'h2', content: 'Channel 数据流' },
      {
        type: 'mermaid',
        content:
          'graph LR\n  A[Producer] -->|jobs channel| B[Worker 1]\n  A --> C[Worker 2]\n  A --> D[Worker 3]\n  B -->|results channel| E[Consumer]\n  C --> E\n  D --> E',
      },
    ],
  },
  {
    id: 4,
    date: '2025-02-22',
    tags: ['Linux', '运维'],
    draft: false,
    color: '#8e44ad',
    series: 's2',
    seriesOrder: 2,
    pinned: false,
    title: 'Linux 进程管理：从 fork 到 systemd',
    blocks: [
      { type: 'h2', content: '进程生命周期' },
      {
        type: 'p',
        content:
          '理解 Linux 进程模型是系统编程的基础。从 fork 创建子进程，到 exec 加载新程序，再到僵尸进程的处理。',
      },
      { type: 'h2', content: '常用命令' },
      {
        type: 'code',
        lang: 'bash',
        content:
          '# 查看进程树\npstree -p\n\n# 查找进程\nps aux | grep nginx\n\n# 终止进程\nkill -9 <PID>\n\n# 后台运行\nnohup ./server &\n\n# systemd 服务管理\nsystemctl status nginx\nsystemctl enable nginx',
      },
      { type: 'h2', content: '进程状态' },
      {
        type: 'table',
        rows: [
          ['状态', '缩写', '说明'],
          ['运行', 'R', '正在运行或就绪'],
          ['睡眠', 'S', '可中断睡眠'],
          ['停止', 'T', '暂停执行'],
          ['僵尸', 'Z', '已终止但未回收'],
        ],
      },
      { type: 'h2', content: '进程创建流程' },
      {
        type: 'mermaid',
        content:
          'graph TD\n  A[父进程] -->|fork| B[子进程]\n  B --> C{exec?}\n  C -->|是| D[加载新程序]\n  C -->|否| E[继续父进程代码]\n  D --> F[运行新程序]\n  F -->|exit| G[僵尸状态]\n  A -->|wait| G\n  G --> H[完全退出]',
      },
    ],
  },
];
var DEFAULT_CHECKINS = [
  {
    id: 1,
    date: '2025-04-18',
    type: 'travel',
    content:
      '🇯🇵 在东京的最后一天，去了 1111下北泽逛二手书店。找到一本 1987 年的旧版《UNIX 编程环境》，300 日元！',
    tags: ['东京', '书'],
    mood: '🥰',
    img: '',
  },
  {
    id: 2,
    date: '2025-04-12',
    type: 'book',
    content: '📖 读完《置身事内》\n\n兰小欢用非常平实的语言讲清楚了地方政府运作逻辑和土地财政的来龙去脉。',
    tags: ['经济', '中国'],
    mood: '😊',
    img: '',
  },
  {
    id: 3,
    date: '2025-04-08',
    type: 'mood',
    content: '今天 debug 了三个小时最后发现少了一个分号。\n但功能跑通的那一刻还是很爽。',
    tags: ['日常', '编程'],
    mood: '😌',
    img: '',
  },
  {
    id: 4,
    date: '2025-03-30',
    type: 'travel',
    content: '🌸 京都岚山竹林，傍晚渡月桥，夕阳把整条河染成橘色。',
    tags: ['京都', '自然'],
    mood: '🥰',
    img: '',
  },
];
var DEFAULT_SERIES = [
  { id: 's1', name: '现代编程语言', desc: '深入理解语言特性' },
  { id: 's2', name: '工程实践', desc: '系统与运维' },
];

// ═══ 版本号（每次更新后修改此数字）═══
