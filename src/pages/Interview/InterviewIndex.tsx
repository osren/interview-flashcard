import { useState } from 'react';
import { useInterviewStore, COMPANY_COLOR_OPTIONS } from '@/store/useInterviewStore';
import { InterviewStatus } from '@/types/interview';
import { Plus, ChevronDown, ChevronRight, X, Check, Clock, Calendar, Pencil, Trash2, MessageSquare, Cloud, CloudOff, Loader2, Sparkles, Share2, FileSearch } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { PageShell, SectionHeader, Button } from '@/components/ui';
import { useInterviewSync } from '@/hooks/useInterviewSync';
import { InterviewGenerateDialog } from './InterviewGenerateDialog';

const STATUS_CONFIG = {
  waiting: { label: '等待', color: 'text-blue-600 bg-blue-50 border-blue-200', icon: Clock },
  passed: { label: '通过', color: 'text-green-600 bg-green-50 border-green-200', icon: Check },
  failed: { label: '失败', color: 'text-red-600 bg-red-50 border-red-200', icon: X },
};

const COMPANY_COLOR_MAP: Record<string, string> = {
  blue: 'from-blue-500 to-blue-600',
  green: 'from-green-500 to-green-600',
  orange: 'from-orange-500 to-orange-600',
  yellow: 'from-yellow-500 to-yellow-600',
  purple: 'from-purple-500 to-purple-600',
  red: 'from-red-500 to-red-600',
  pink: 'from-pink-500 to-pink-600',
  cyan: 'from-cyan-500 to-cyan-600',
  gray: 'from-gray-500 to-gray-600',
};

const DEPARTMENT_COLOR_MAP: Record<string, string> = {
  blue: 'from-blue-400 to-blue-500',
  green: 'from-green-400 to-green-500',
  orange: 'from-orange-400 to-orange-500',
  yellow: 'from-yellow-400 to-yellow-500',
  purple: 'from-purple-400 to-purple-500',
  red: 'from-red-400 to-red-500',
  pink: 'from-pink-400 to-pink-500',
  cyan: 'from-cyan-400 to-cyan-500',
  gray: 'from-gray-400 to-gray-500',
};

export function InterviewIndex() {
  const navigate = useNavigate();
  const interviewSync = useInterviewSync();
  const {
    companies,
    lastVisitedCompany,
    lastVisitedDepartment,
    addCompany,
    removeCompany,
    updateCompany,
    addDepartment,
    removeDepartment,
    updateDepartment,
    addSession,
    removeSession,
    updateSessionName,
    updateSessionDate,
    updateSessionStatus,
    setLastVisited,
  } = useInterviewStore();

  // 展开状态
  const [expandedCompanies, setExpandedCompanies] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    if (lastVisitedCompany) initial.add(lastVisitedCompany);
    return initial;
  });
  const [expandedDepartments, setExpandedDepartments] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    if (lastVisitedDepartment) initial.add(lastVisitedDepartment);
    return initial;
  });

  // 编辑状态 - 公司
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyColor, setNewCompanyColor] = useState('blue');
  const [isAddingCompany, setIsAddingCompany] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateMode, setGenerateMode] = useState<'list' | 'jd'>('list');
  const [editingCompanyId, setEditingCompanyId] = useState<string | null>(null);
  const [editCompanyName, setEditCompanyName] = useState('');
  const [editCompanyColor, setEditCompanyColor] = useState('');

  // 编辑状态 - 部门
  const [newDepartmentName, setNewDepartmentName] = useState('');
  const [addingDeptToCompany, setAddingDeptToCompany] = useState<string | null>(null);
  const [editingDepartmentId, setEditingDepartmentId] = useState<string | null>(null);
  const [editDepartmentName, setEditDepartmentName] = useState('');

  // 场次
  const [newSessionName, setNewSessionName] = useState('');
  const [newSessionDate, setNewSessionDate] = useState('');
  const [addingSessionToDept, setAddingSessionToDept] = useState<string | null>(null);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editSessionName, setEditSessionName] = useState('');
  const [editSessionDate, setEditSessionDate] = useState('');

  const toggleCompany = (companyId: string) => {
    setExpandedCompanies((prev) => {
      const next = new Set(prev);
      if (next.has(companyId)) {
        next.delete(companyId);
      } else {
        next.add(companyId);
      }
      return next;
    });
  };

  const toggleDepartment = (departmentId: string) => {
    setExpandedDepartments((prev) => {
      const next = new Set(prev);
      if (next.has(departmentId)) {
        next.delete(departmentId);
      } else {
        next.add(departmentId);
      }
      return next;
    });
  };

  const handleStatusChange = (
    e: React.MouseEvent,
    companyId: string,
    departmentId: string,
    sessionId: string,
    currentStatus: InterviewStatus
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const statusMap: Record<InterviewStatus, InterviewStatus> = {
      waiting: 'passed',
      passed: 'failed',
      failed: 'waiting',
    };
    updateSessionStatus(companyId, departmentId, sessionId, statusMap[currentStatus]);
  };

  const handleSessionClick = (
    companyId: string,
    departmentId: string,
    sessionId: string
  ) => {
    setLastVisited(companyId, departmentId, sessionId);
    navigate(`/interview/${companyId}/${departmentId}/${sessionId}`);
  };

  // 公司操作
  const handleAddCompany = () => {
    if (newCompanyName.trim()) {
      addCompany(newCompanyName.trim(), newCompanyColor);
      setNewCompanyName('');
      setNewCompanyColor('blue');
      setIsAddingCompany(false);
    }
  };

  const handleEditCompany = (companyId: string, name: string, color: string) => {
    setEditingCompanyId(companyId);
    setEditCompanyName(name);
    setEditCompanyColor(color);
  };

  const handleSaveEditCompany = () => {
    if (editingCompanyId && editCompanyName.trim()) {
      updateCompany(editingCompanyId, editCompanyName.trim(), editCompanyColor);
      setEditingCompanyId(null);
      setEditCompanyName('');
      setEditCompanyColor('');
    }
  };

  const handleDeleteCompany = (companyId: string, companyName: string) => {
    if (confirm(`确定删除公司"${companyName}"吗？所有部门和新次都将被删除。`)) {
      removeCompany(companyId);
      setExpandedCompanies((prev) => {
        const next = new Set(prev);
        next.delete(companyId);
        return next;
      });
    }
  };

  // 部门操作
  const handleAddDepartment = (companyId: string) => {
    if (newDepartmentName.trim()) {
      addDepartment(companyId, newDepartmentName.trim());
      setNewDepartmentName('');
      setAddingDeptToCompany(null);
    }
  };

  const handleSaveEditDepartment = (companyId: string) => {
    if (editingDepartmentId && editDepartmentName.trim()) {
      updateDepartment(companyId, editingDepartmentId, editDepartmentName.trim());
      setEditingDepartmentId(null);
      setEditDepartmentName('');
    }
  };

  const handleDeleteDepartment = (companyId: string, departmentId: string, departmentName: string) => {
    if (confirm(`确定删除部门"${departmentName}"吗？所有场次都将被删除。`)) {
      removeDepartment(companyId, departmentId);
      setExpandedDepartments((prev) => {
        const next = new Set(prev);
        next.delete(departmentId);
        return next;
      });
    }
  };

  // 场次操作
  const handleAddSession = (companyId: string, departmentId: string) => {
    const name = newSessionName.trim() || '一面';
    const date = newSessionDate || new Date().toISOString().split('T')[0];
    addSession(companyId, departmentId, name, date);
    setNewSessionName('');
    setNewSessionDate('');
    setAddingSessionToDept(null);
  };

  const handleEditSession = (sessionId: string, name: string, date: string) => {
    setEditingSessionId(sessionId);
    setEditSessionName(name);
    setEditSessionDate(date);
  };

  const handleSaveEditSession = (companyId: string, departmentId: string, sessionId: string) => {
    if (editSessionName.trim()) {
      updateSessionName(companyId, departmentId, sessionId, editSessionName.trim());
      updateSessionDate(companyId, departmentId, sessionId, editSessionDate);
      setEditingSessionId(null);
      setEditSessionName('');
      setEditSessionDate('');
    }
  };

  const handleDeleteSession = (companyId: string, departmentId: string, sessionId: string, sessionName: string) => {
    if (confirm(`确定删除场次"${sessionName}"吗？这份面经笔记也会被删除。`)) {
      removeSession(companyId, departmentId, sessionId);
    }
  };

  return (
    <PageShell withDots={false}>
      <SectionHeader
        icon={<MessageSquare size={24} className="text-white" strokeWidth={2.5} />}
        title="面经记录"
        description="记录每一次面试，持续更新"
      />

      <>

      <div className="mb-5 flex items-center gap-2 text-xs text-stone-500" role="status" aria-live="polite">
        {interviewSync.status === 'loading' || interviewSync.status === 'syncing' ? <Loader2 size={14} className="animate-spin" /> : interviewSync.status === 'local_only' || !interviewSync.isLoggedIn ? <CloudOff size={14} /> : <Cloud size={14} />}
        <span>
          {interviewSync.status === 'loading' ? '正在后台读取云端；当前先显示本地面经…'
            : interviewSync.status === 'syncing' ? '面经正在保存到云端…'
              : interviewSync.status === 'synced' ? `已同步到云端${interviewSync.lastSyncedAt ? ` · ${new Date(interviewSync.lastSyncedAt).toLocaleString('zh-CN')}` : ''}`
                : interviewSync.status === 'error' ? `云端同步失败：${interviewSync.error ?? '请检查网络后重试'}`
                  : interviewSync.status === 'local_only' ? '云端表尚未就绪，当前仅保存在本机'
                    : interviewSync.isLoggedIn ? '面经云端同步待启动'
                      : interviewSync.isConfigured ? '登录后可同步面经；当前内容保存在本机' : 'Supabase 未配置，当前内容保存在本机'}
        </span>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Button
          onClick={() => { setGenerateMode('list'); setIsGenerating(true); }}
          className="gap-2"
        >
          <Sparkles size={16} />
          AI 生成面经
        </Button>
        <Button
          onClick={() => { setGenerateMode('jd'); setIsGenerating(true); }}
          variant="outline"
          className="gap-2"
        >
          <FileSearch size={16} />
          按 JD 模拟面试
        </Button>
        <Button onClick={() => setIsAddingCompany(true)} variant="outline" className="gap-2">
          <Plus size={16} />
          新增公司
        </Button>
        <Button onClick={() => navigate('/interviews')} variant="outline" className="gap-2">
          <Share2 size={16} />
          共享面经
        </Button>
      </div>

        {/* 新增公司表单 */}
        <AnimatePresence>
          {isAddingCompany && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-6 p-4 surface-panel"
            >
              <div className="flex flex-col gap-3">
                <input
                  type="text"
                  value={newCompanyName}
                  onChange={(e) => setNewCompanyName(e.target.value)}
                  placeholder="输入公司名称"
                  className="flex-1 px-4 py-2.5 bg-gray-50 dark:bg-gray-700 rounded-xl border border-gray-200 dark:border-gray-600 focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none text-gray-900 dark:text-white"
                  autoFocus
                />
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-500 dark:text-gray-400">选择色系:</span>
                  <div className="flex gap-2">
                    {COMPANY_COLOR_OPTIONS.map((color) => (
                      <button
                        key={color.value}
                        type="button"
                        onClick={() => setNewCompanyColor(color.value)}
                        className={`w-8 h-8 rounded-lg bg-gradient-to-br ${COMPANY_COLOR_MAP[color.value]} ${
                          newCompanyColor === color.value ? 'ring-2 ring-offset-2 ring-gray-400' : ''
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleAddCompany}
                    className="flex items-center gap-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors"
                  >
                    <Check size={16} />
                    确定
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingCompany(false);
                      setNewCompanyName('');
                    }}
                    className="flex items-center gap-1 px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                  >
                    <X size={16} />
                    取消
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 公司列表 */}
        {companies.length === 0 ? (
          <div className="text-center py-16 surface-panel">
            <p className="text-ink-secondary font-medium">暂无面经记录</p>
            <p className="text-ink-muted text-sm mt-1">点击上方「新增公司」开始记录</p>
          </div>
        ) : (
          <div className="space-y-4">
            {companies.map((company) => (
              <motion.div
                key={company.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="surface-card overflow-hidden"
              >
                {/* 公司行 */}
                <div
                  className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                  onClick={() => toggleCompany(company.id)}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full bg-gradient-to-br ${COMPANY_COLOR_MAP[company.color]}`} />
                    {editingCompanyId === company.id ? (
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          value={editCompanyName}
                          onChange={(e) => setEditCompanyName(e.target.value)}
                          className="px-2 py-1 bg-white dark:bg-gray-700 rounded border border-gray-200 dark:border-gray-600 text-sm outline-none text-gray-900 dark:text-white"
                          autoFocus
                        />
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={handleSaveEditCompany}
                            className="p-1 text-green-600 hover:bg-green-50 rounded"
                          >
                            <Check size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCompanyId(null)}
                            className="p-1 text-gray-400 hover:bg-gray-100 rounded"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <span className="font-semibold text-gray-900 dark:text-white">{company.name}</span>
                        <span className="text-sm text-gray-400 dark:text-gray-500">({company.departments.length} 个部门)</span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {editingCompanyId !== company.id && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAddingDeptToCompany(company.id);
                          }}
                          className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="新增部门"
                        >
                          <Plus size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditCompany(company.id, company.name, company.color);
                          }}
                          className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="编辑公司"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCompany(company.id, company.name);
                          }}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="删除公司"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                    {expandedCompanies.has(company.id) ? (
                      <ChevronDown size={20} className="text-gray-400" />
                    ) : (
                      <ChevronRight size={20} className="text-gray-400" />
                    )}
                  </div>
                </div>

                {/* 部门列表 */}
                <AnimatePresence>
                  {expandedCompanies.has(company.id) && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="border-t border-gray-100"
                    >
                      <div className="p-4 space-y-3">
                        {/* 新增部门 */}
                        {addingDeptToCompany === company.id && (
                          <div className="flex items-center gap-2 mb-4 p-3 bg-gray-50 dark:bg-gray-700 rounded-xl">
                            <input
                              type="text"
                              value={newDepartmentName}
                              onChange={(e) => setNewDepartmentName(e.target.value)}
                              placeholder="输入部门名称"
                              className="flex-1 px-3 py-2 bg-white dark:bg-gray-600 rounded-lg border border-gray-200 dark:border-gray-500 text-sm outline-none text-gray-900 dark:text-white"
                              autoFocus
                              onKeyDown={(e) => e.key === 'Enter' && handleAddDepartment(company.id)}
                            />
                            <button
                              type="button"
                              onClick={() => handleAddDepartment(company.id)}
                              className="p-2 text-green-600 hover:bg-green-50 rounded-lg"
                            >
                              <Check size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAddingDeptToCompany(null);
                                setNewDepartmentName('');
                              }}
                              className="p-2 text-gray-400 hover:bg-gray-100 rounded-lg"
                            >
                              <X size={16} />
                            </button>
                          </div>
                        )}

                        {company.departments.map((dept) => (
                          <div key={dept.id} className="space-y-2">
                            {/* 部门行 */}
                            <div
                              className="flex items-center justify-between px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 cursor-pointer transition-colors"
                              onClick={() => toggleDepartment(dept.id)}
                            >
                              <div className="flex items-center gap-2">
                                <div className={`w-2 h-2 rounded-full bg-gradient-to-br ${DEPARTMENT_COLOR_MAP[company.color]}`} />
                                {editingDepartmentId === dept.id ? (
                                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                    <input
                                      type="text"
                                      value={editDepartmentName}
                                      onChange={(e) => setEditDepartmentName(e.target.value)}
                                      className="px-2 py-1 bg-white dark:bg-gray-600 rounded border border-gray-200 dark:border-gray-500 text-sm outline-none text-gray-900 dark:text-white"
                                      autoFocus
                                      onKeyDown={(e) => e.key === 'Enter' && handleSaveEditDepartment(company.id)}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleSaveEditDepartment(company.id)}
                                      className="p-1 text-green-600 hover:bg-green-50 rounded"
                                    >
                                      <Check size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingDepartmentId(null)}
                                      className="p-1 text-gray-400 hover:bg-gray-100 rounded"
                                    >
                                      <X size={14} />
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <span className="font-medium text-gray-800 dark:text-gray-100">{dept.name}</span>
                                    <span className="text-sm text-gray-400 dark:text-gray-500">({dept.sessions.length} 场)</span>
                                  </>
                                )}
                              </div>
                              <div className="flex items-center gap-1">
                                {editingDepartmentId !== dept.id && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteDepartment(company.id, dept.id, dept.name);
                                      }}
                                      className="p-1 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                                      title="删除部门"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setAddingSessionToDept(`${company.id}-${dept.id}`);
                                      }}
                                      className="p-1 text-gray-300 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                      title="新增场次"
                                    >
                                      <Plus size={12} />
                                    </button>
                                  </>
                                )}
                                {expandedDepartments.has(dept.id) ? (
                                  <ChevronDown size={16} className="text-gray-400" />
                                ) : (
                                  <ChevronRight size={16} className="text-gray-400" />
                                )}
                              </div>
                            </div>

                            {/* 场次列表 */}
                            <AnimatePresence>
                              {expandedDepartments.has(dept.id) && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="pl-6 space-y-2"
                                >
                                  {dept.sessions.map((session) => {
                                    const StatusIcon = STATUS_CONFIG[session.status].icon;
                                    const isEditing = editingSessionId === session.id;
                                    return (
                                      <div
                                        key={session.id}
                                        className="flex items-center justify-between px-4 py-3 rounded-xl bg-white dark:bg-gray-700 border border-gray-100 dark:border-gray-600 hover:border-gray-200 dark:hover:border-gray-500 cursor-pointer transition-all hover:shadow-sm"
                                        onClick={() => !isEditing && handleSessionClick(company.id, dept.id, session.id)}
                                      >
                                        {isEditing ? (
                                          <div className="flex items-center gap-2 flex-1" onClick={(e) => e.stopPropagation()}>
                                            <input
                                              type="text"
                                              value={editSessionName}
                                              onChange={(e) => setEditSessionName(e.target.value)}
                                              className="flex-1 px-2 py-1 bg-gray-50 dark:bg-gray-600 rounded border border-gray-200 dark:border-gray-500 text-sm outline-none text-gray-900 dark:text-white"
                                              autoFocus
                                            />
                                            <input
                                              type="date"
                                              value={editSessionDate}
                                              onChange={(e) => setEditSessionDate(e.target.value)}
                                              className="px-2 py-1 bg-gray-50 dark:bg-gray-600 rounded border border-gray-200 dark:border-gray-500 text-sm outline-none text-gray-900 dark:text-white"
                                            />
                                            <button
                                              type="button"
                                              onClick={() => handleSaveEditSession(company.id, dept.id, session.id)}
                                              className="p-1 text-green-600 hover:bg-green-50 rounded"
                                            >
                                              <Check size={14} />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => setEditingSessionId(null)}
                                              className="p-1 text-gray-400 hover:bg-gray-100 rounded"
                                            >
                                              <X size={14} />
                                            </button>
                                          </div>
                                        ) : (
                                          <>
                                            <div className="flex items-center gap-3">
                                              <span className="text-sm font-medium text-gray-700 dark:text-gray-200">{session.name}</span>
                                              <span className="text-gray-300 dark:text-gray-500">|</span>
                                              <Calendar size={14} className="text-gray-400" />
                                              <span className="text-sm text-gray-400 dark:text-gray-500">{session.date}</span>
                                            </div>
                                            <div className="flex items-center gap-1">
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleEditSession(session.id, session.name, session.date);
                                                }}
                                                className="p-1 text-gray-300 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                title="编辑场次"
                                              >
                                                <Pencil size={12} />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleDeleteSession(company.id, dept.id, session.id, session.name);
                                                }}
                                                className="p-1 text-gray-300 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                title="删除场次"
                                              >
                                                <Trash2 size={12} />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={(e) =>
                                                  handleStatusChange(e, company.id, dept.id, session.id, session.status)
                                                }
                                                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_CONFIG[session.status].color}`}
                                              >
                                                <StatusIcon size={12} />
                                                {STATUS_CONFIG[session.status].label}
                                              </button>
                                            </div>
                                          </>
                                        )}
                                      </div>
                                    );
                                  })}

                                  {/* 新增场次 */}
                                  {addingSessionToDept === `${company.id}-${dept.id}` && (
                                    <div className="flex items-center gap-2 px-4 py-2">
                                      <input
                                        type="text"
                                        value={newSessionName}
                                        onChange={(e) => setNewSessionName(e.target.value)}
                                        placeholder="场次名称(如一面)"
                                        className="flex-1 px-3 py-1.5 bg-gray-50 dark:bg-gray-600 rounded-lg border border-gray-200 dark:border-gray-500 text-sm outline-none text-gray-900 dark:text-white"
                                        onKeyDown={(e) => e.key === 'Enter' && handleAddSession(company.id, dept.id)}
                                      />
                                      <input
                                        type="date"
                                        value={newSessionDate}
                                        onChange={(e) => setNewSessionDate(e.target.value)}
                                        className="px-3 py-1.5 bg-gray-50 dark:bg-gray-600 rounded-lg border border-gray-200 dark:border-gray-500 text-sm outline-none text-gray-900 dark:text-white"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleAddSession(company.id, dept.id)}
                                        className="p-1.5 text-green-600 hover:bg-green-50 rounded-lg"
                                      >
                                        <Check size={14} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAddingSessionToDept(null);
                                          setNewSessionName('');
                                          setNewSessionDate('');
                                        }}
                                        className="p-1.5 text-gray-400 hover:bg-gray-100 rounded-lg"
                                      >
                                        <X size={14} />
                                      </button>
                                    </div>
                                  )}
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </div>
        )}
      </>

      <InterviewGenerateDialog
        open={isGenerating}
        onClose={() => setIsGenerating(false)}
        companies={companies}
        initialMode={generateMode}
      />
    </PageShell>
  );
}
