import { Suspense, lazy, useState, type ComponentType, type ReactNode } from 'react';
import { Routes, Route, Link, Navigate } from 'react-router-dom';
import { AppShell, Footer } from '@/components/Layout';
import { hasSeenIntro } from '@/lib/intro';
import { ThemeProvider } from '@/components/ThemeProvider';
import { CampusJobSyncProvider } from '@/hooks/useCampusJobSync';
import { LearningSyncProvider } from '@/hooks/useLearningSync';
import { InterviewSyncProvider } from '@/hooks/useInterviewSync';
import { ResumeSyncProvider } from '@/hooks/useResumeSync';
import { Button, PageLoadingSkeleton } from '@/components/ui';
import { SeoManager } from '@/components/SeoManager';

function lazyPage<T extends ComponentType<unknown>>(
  factory: () => Promise<{ default: T } | Record<string, T>>,
  exportName?: string
) {
  return lazy(async () => {
    const mod = await factory();
    if (exportName && exportName in mod) {
      return { default: (mod as Record<string, T>)[exportName] };
    }
    if ('default' in mod && mod.default) {
      return { default: mod.default as T };
    }
    throw new Error(`Lazy page export missing: ${exportName ?? 'default'}`);
  });
}

const Favorites = lazyPage(() => import('@/pages/Favorites'), 'Favorites');
// 首页 / 使用介绍 / 秋招 都不再进引导包，避免访问收藏页时被迫下载用不到的页面代码
const HomePage = lazyPage(() => import('@/pages/Home'), 'Home');
const IntroPage = lazyPage(() => import('@/pages/Intro'), 'Intro');
const CampusIndex = lazyPage(() => import('@/pages/Campus'), 'CampusIndex');
const PlannerPage = lazyPage(() => import('@/pages/Planner'), 'PlannerPage');
const CoreIndex = lazyPage(() => import('@/pages/Core'), 'CoreIndex');
const CoreChapter = lazyPage(() => import('@/pages/Core'), 'CoreChapter');
const ProjectsIndex = lazyPage(() => import('@/pages/Projects'), 'ProjectsIndex');
const ProjectDetail = lazyPage(() => import('@/pages/Projects'), 'ProjectDetail');
const MpxIndex = lazyPage(() => import('@/pages/Mpx'), 'MpxIndex');
const MpxChapter = lazyPage(() => import('@/pages/Mpx'), 'MpxChapter');
const BackendIndex = lazyPage(() => import('@/pages/Backend'), 'BackendIndex');
const BackendChapter = lazyPage(() => import('@/pages/Backend'), 'BackendChapter');
const CustomCardsPage = lazyPage(() => import('@/pages/Custom'), 'CustomCardsPage');
const ResumePage = lazyPage(() => import('@/pages/Resume/ResumePage'), 'ResumePage');
const InterviewIndex = lazyPage(() => import('@/pages/Interview'), 'InterviewIndex');
const InterviewDetail = lazyPage(() => import('@/pages/Interview'), 'InterviewDetail');
const SharedInterviewIndex = lazyPage(() => import('@/pages/SharedInterviews'), 'SharedInterviewIndex');
const SharedInterviewDetail = lazyPage(() => import('@/pages/SharedInterviews'), 'SharedInterviewDetail');
const AIIndex = lazyPage(() => import('@/pages/AI'), 'AIIndex');
const AIDetail = lazyPage(() => import('@/pages/AI'), 'AIDetail');
const GithubTrending = lazyPage(() => import('@/pages/AI/GithubTrending'), 'GithubTrending');
const LLMHandbookPage = lazyPage(() => import('@/pages/LLMHandbook'), 'LLMHandbookPage');
const RJSFDemo = lazyPage(() => import('@/pages/RJSF'), 'RJSFDemo');
const CardImagePreview = lazyPage(() => import('@/pages/Preview/CardImagePreview'), 'CardImagePreview');

function RouteFallback() {
  return <PageLoadingSkeleton />;
}

function LazyRoute({ children }: { children: ReactNode }) {
  return <Suspense fallback={<RouteFallback />}>{children}</Suspense>;
}

/** 第一次进站先看使用介绍，看过之后直接落到工作台 */
function HomeGate() {
  const [seen] = useState(hasSeenIntro);
  if (!seen) return <Navigate to="/intro" replace />;
  return (
    <LazyRoute>
      <HomePage />
    </LazyRoute>
  );
}

function App() {
  return (
    <ThemeProvider>
      <CampusJobSyncProvider>
        <LearningSyncProvider>
        <InterviewSyncProvider>
          <ResumeSyncProvider>
          <AppShell>
            <SeoManager />
            {/* 简历上传入口固定在 /resume 页面内，不再全局挂右下角浮动按钮（会与 AI 助手入口重叠） */}
            <Routes>
              <Route path="/" element={<HomeGate />} />
              <Route
                path="/intro"
                element={
                  <LazyRoute>
                    <IntroPage />
                  </LazyRoute>
                }
              />

              <Route
                path="/core"
                element={
                  <LazyRoute>
                    <CoreIndex />
                  </LazyRoute>
                }
              />
              <Route
                path="/core/:chapterId"
                element={
                  <LazyRoute>
                    <CoreChapter />
                  </LazyRoute>
                }
              />

              <Route
                path="/projects"
                element={
                  <LazyRoute>
                    <ProjectsIndex />
                  </LazyRoute>
                }
              />
              <Route
                path="/projects/:projectId"
                element={
                  <LazyRoute>
                    <ProjectDetail />
                  </LazyRoute>
                }
              />

              <Route
                path="/mpx"
                element={
                  <LazyRoute>
                    <MpxIndex />
                  </LazyRoute>
                }
              />
              <Route
                path="/mpx/:chapterId"
                element={
                  <LazyRoute>
                    <MpxChapter />
                  </LazyRoute>
                }
              />

              <Route
                path="/backend"
                element={
                  <LazyRoute>
                    <BackendIndex />
                  </LazyRoute>
                }
              />
              <Route
                path="/backend/:chapterId"
                element={
                  <LazyRoute>
                    <BackendChapter />
                  </LazyRoute>
                }
              />

              <Route
                path="/llm-handbook"
                element={
                  <LazyRoute>
                    <LLMHandbookPage />
                  </LazyRoute>
                }
              />

              <Route
                path="/custom"
                element={
                  <LazyRoute>
                    <CustomCardsPage />
                  </LazyRoute>
                }
              />
              <Route
                path="/favorites"
                element={
                  <LazyRoute>
                    <Favorites />
                  </LazyRoute>
                }
              />
              <Route
                path="/planner"
                element={
                  <LazyRoute>
                    <PlannerPage />
                  </LazyRoute>
                }
              />
              <Route
                path="/resume"
                element={
                  <LazyRoute>
                    <ResumePage />
                  </LazyRoute>
                }
              />

              <Route
                path="/interview"
                element={
                  <LazyRoute>
                    <InterviewIndex />
                  </LazyRoute>
                }
              />
              <Route
                path="/interview/:companyId/:departmentId/:sessionId"
                element={
                  <LazyRoute>
                    <InterviewDetail />
                  </LazyRoute>
                }
              />

              {/* 共享面经是公开只读内容，数据来自 shared_interviews，不依赖个人 store */}
              <Route
                path="/interviews"
                element={
                  <LazyRoute>
                    <SharedInterviewIndex />
                  </LazyRoute>
                }
              />
              <Route
                path="/interviews/:shareId"
                element={
                  <LazyRoute>
                    <SharedInterviewDetail />
                  </LazyRoute>
                }
              />

              <Route
                path="/campus"
                element={
                  <LazyRoute>
                    <CampusIndex />
                  </LazyRoute>
                }
              />

              <Route
                path="/ai"
                element={
                  <LazyRoute>
                    <AIIndex />
                  </LazyRoute>
                }
              />
              <Route
                path="/ai/github-trending"
                element={
                  <LazyRoute>
                    <GithubTrending />
                  </LazyRoute>
                }
              />
              <Route
                path="/ai/:projectId"
                element={
                  <LazyRoute>
                    <AIDetail />
                  </LazyRoute>
                }
              />

              <Route
                path="/rjsf"
                element={
                  <LazyRoute>
                    <RJSFDemo />
                  </LazyRoute>
                }
              />
              <Route
                path="/preview/card-image"
                element={
                  <LazyRoute>
                    <CardImagePreview />
                  </LazyRoute>
                }
              />

              <Route
                path="*"
                element={
                  <div className="min-h-[60vh] flex items-center justify-center px-4">
                    <div className="text-center surface-panel p-12 max-w-md">
                      <div className="text-7xl font-display font-bold text-gradient-brand mb-4">404</div>
                      <p className="text-ink-secondary mb-6">这个页面好像还没准备好</p>
                      <Link to="/">
                        <Button>返回首页</Button>
                      </Link>
                    </div>
                  </div>
                }
              />
            </Routes>
            <Footer />
          </AppShell>
          </ResumeSyncProvider>
        </InterviewSyncProvider>
        </LearningSyncProvider>
      </CampusJobSyncProvider>
    </ThemeProvider>
  );
}

export default App;
