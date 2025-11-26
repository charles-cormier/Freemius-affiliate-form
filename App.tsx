import React, { useState, useEffect } from 'react';
import { 
  Key, 
  Database, 
  Settings, 
  CheckCircle, 
  AlertCircle, 
  Play, 
  Loader2, 
  Wand2,
  Users,
  LayoutDashboard,
  Info
} from 'lucide-react';

import { 
  FreemiusCredentials, 
  FreemiusPlugin, 
  AffiliateSettings, 
  ProcessingStatus,
  AppStep 
} from './types';
import { fetchPlugins, updatePluginAffiliateSettings } from './services/freemiusApi';
import { generateAffiliateDescription } from './services/geminiService';

const App: React.FC = () => {
  // State
  const [step, setStep] = useState<AppStep>(AppStep.CONNECT);
  const [creds, setCreds] = useState<FreemiusCredentials>({ developerId: '', publicKey: '', secretKey: '' });
  const [useMock, setUseMock] = useState(false); // Changed default to FALSE to use real API
  const [plugins, setPlugins] = useState<FreemiusPlugin[]>([]);
  const [selectedPluginIds, setSelectedPluginIds] = useState<Set<number>>(new Set());
  const [settings, setSettings] = useState<AffiliateSettings>({
    enabled: true,
    commissionPercentage: 20,
    cookieDays: 30,
    terms: ''
  });
  const [loading, setLoading] = useState(false);
  const [processingStatuses, setProcessingStatuses] = useState<ProcessingStatus[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // --- Handlers ---

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setPlugins([]); // Clear existing list to avoid stale data
    
    // Trim credentials to avoid errors with accidental spaces
    const cleanCreds = {
        developerId: creds.developerId.trim(),
        publicKey: creds.publicKey.trim(),
        secretKey: creds.secretKey.trim()
    };

    try {
      const fetchedPlugins = await fetchPlugins(cleanCreds, useMock);
      setPlugins(fetchedPlugins);
      // Select all by default
      setSelectedPluginIds(new Set(fetchedPlugins.map(p => p.id)));
      setStep(AppStep.SELECT_PRODUCTS);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to connect. Check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const togglePluginSelection = (id: number) => {
    const newSet = new Set(selectedPluginIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedPluginIds(newSet);
  };

  const handleGenerateTerms = async () => {
    setLoading(true);
    try {
      const desc = await generateAffiliateDescription(settings.commissionPercentage, settings.cookieDays);
      setSettings(prev => ({ ...prev, terms: desc }));
    } catch (err) {
      console.error(err);
      alert("Failed to generate content. Is your API Key configured?");
    } finally {
      setLoading(false);
    }
  };

  const handleBulkUpdate = async () => {
    setStep(AppStep.PROCESSING);
    
    // Use trimmed credentials
    const cleanCreds = {
        developerId: creds.developerId.trim(),
        publicKey: creds.publicKey.trim(),
        secretKey: creds.secretKey.trim()
    };

    const pluginsToProcess = plugins.filter(p => selectedPluginIds.has(p.id));
    
    // Initialize statuses
    setProcessingStatuses(pluginsToProcess.map(p => ({ pluginId: p.id, status: 'pending' })));

    for (const plugin of pluginsToProcess) {
      setProcessingStatuses(prev => prev.map(s => s.pluginId === plugin.id ? { ...s, status: 'processing' } : s));
      
      try {
        await updatePluginAffiliateSettings(cleanCreds, plugin.id, settings, useMock);
        setProcessingStatuses(prev => prev.map(s => s.pluginId === plugin.id ? { ...s, status: 'success' } : s));
      } catch (err: any) {
        setProcessingStatuses(prev => prev.map(s => s.pluginId === plugin.id ? { ...s, status: 'error', message: err.message } : s));
      }
    }
  };

  // --- Render Steps ---

  const renderConnect = () => (
    <div className="max-w-md mx-auto bg-white p-8 rounded-xl shadow-lg border border-slate-100">
      <div className="text-center mb-6">
        <div className="bg-indigo-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
          <Key className="w-8 h-8 text-indigo-600" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800">Connect to Freemius</h2>
        <p className="text-slate-500 mt-2 text-sm">
          Enter your Developer API credentials. You can find these in your Freemius Dashboard under Settings &gt; API.
        </p>
      </div>

      <div className="bg-blue-50 border border-blue-100 p-4 rounded-lg mb-6">
        <div className="flex items-start">
            <Info className="w-5 h-5 text-blue-600 mt-0.5 mr-2 flex-shrink-0" />
            <p className="text-sm text-blue-800">
                <strong>Important:</strong> If you are running this locally (localhost), you may need a browser extension to 
                <span className="font-semibold"> Allow CORS</span>. The Freemius API blocks direct browser requests from local environments by default.
            </p>
        </div>
      </div>

      <form onSubmit={handleConnect} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Developer ID</label>
          <input 
            type="text" 
            required
            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            value={creds.developerId}
            onChange={e => setCreds({...creds, developerId: e.target.value})}
            placeholder="e.g. 1234"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Public Key</label>
          <input 
            type="text" 
            required
            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            value={creds.publicKey}
            onChange={e => setCreds({...creds, publicKey: e.target.value})}
            placeholder="pk_..."
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Secret Key</label>
          <input 
            type="password" 
            required
            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            value={creds.secretKey}
            onChange={e => setCreds({...creds, secretKey: e.target.value})}
            placeholder="sk_..."
          />
        </div>

        <div className="flex items-center space-x-2 py-2">
            <input 
                type="checkbox" 
                id="mockMode"
                checked={useMock}
                onChange={e => setUseMock(e.target.checked)}
                className="rounded text-indigo-600 focus:ring-indigo-500"
            />
            <label htmlFor="mockMode" className="text-sm text-slate-600">
                Use Simulation Mode (Mock Data)
            </label>
        </div>

        {errorMsg && (
          <div className="bg-red-50 text-red-600 p-3 rounded-md text-sm flex items-start border border-red-100">
            <AlertCircle className="w-4 h-4 mr-2 mt-0.5 flex-shrink-0" />
            <span className="break-words w-full">{errorMsg}</span>
          </div>
        )}

        <button 
          type="submit" 
          disabled={loading}
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-lg transition-colors flex items-center justify-center"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Fetch Products"}
        </button>
      </form>
    </div>
  );

  const renderSelectProducts = () => (
    <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-slate-800">Select Products</h2>
            <div className="space-x-4">
                <button 
                    onClick={() => setStep(AppStep.CONNECT)}
                    className="text-slate-500 hover:text-slate-800"
                >
                    Back
                </button>
                <button 
                    onClick={() => setStep(AppStep.CONFIGURE)}
                    disabled={selectedPluginIds.size === 0}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-lg font-medium disabled:opacity-50"
                >
                    Next: Configure ({selectedPluginIds.size})
                </button>
            </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                <span className="text-sm font-medium text-slate-600">
                    Found {plugins.length} products
                </span>
                <button 
                    onClick={() => {
                        if (selectedPluginIds.size === plugins.length) {
                            setSelectedPluginIds(new Set());
                        } else {
                            setSelectedPluginIds(new Set(plugins.map(p => p.id)));
                        }
                    }}
                    className="text-indigo-600 text-sm font-medium hover:underline"
                >
                    {selectedPluginIds.size === plugins.length ? 'Deselect All' : 'Select All'}
                </button>
            </div>
            <div className="divide-y divide-slate-100 max-h-[60vh] overflow-y-auto">
                {plugins.map(plugin => (
                    <div 
                        key={plugin.id} 
                        className={`flex items-center p-4 hover:bg-slate-50 transition-colors cursor-pointer ${selectedPluginIds.has(plugin.id) ? 'bg-indigo-50/50' : ''}`}
                        onClick={() => togglePluginSelection(plugin.id)}
                    >
                        <div className="flex-shrink-0 mr-4">
                            <input 
                                type="checkbox" 
                                checked={selectedPluginIds.has(plugin.id)}
                                onChange={() => {}} 
                                className="w-5 h-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 pointer-events-none"
                            />
                        </div>
                        <img 
                            src={plugin.img_url || 'https://via.placeholder.com/64'} 
                            alt={plugin.title} 
                            className="w-10 h-10 rounded-md object-cover mr-4 bg-slate-200"
                            onError={(e) => { (e.target as HTMLImageElement).src = 'https://via.placeholder.com/64?text=IMG' }}
                        />
                        <div className="flex-1">
                            <h3 className="font-medium text-slate-900">{plugin.title}</h3>
                            <p className="text-sm text-slate-500">ID: {plugin.id} • Slug: {plugin.slug}</p>
                        </div>
                        <div className="text-right">
                            {plugin.is_affiliate_program_enabled ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                    Active
                                </span>
                            ) : (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800">
                                    Inactive
                                </span>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    </div>
  );

  const renderConfigure = () => (
    <div className="max-w-3xl mx-auto">
        <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-slate-800">Affiliate Settings</h2>
            <div className="space-x-4">
                <button 
                    onClick={() => setStep(AppStep.SELECT_PRODUCTS)}
                    className="text-slate-500 hover:text-slate-800"
                >
                    Back
                </button>
                <button 
                    onClick={handleBulkUpdate}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-lg font-medium shadow-md shadow-indigo-200"
                >
                    Apply to {selectedPluginIds.size} Products
                </button>
            </div>
        </div>

        <div className="bg-white rounded-xl shadow-lg border border-slate-100 p-8 space-y-8">
            {/* Main Toggle */}
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg border border-slate-200">
                <div>
                    <h3 className="text-lg font-medium text-slate-900">Enable Affiliate Program</h3>
                    <p className="text-sm text-slate-500">Turn the affiliate program on/off for selected products</p>
                </div>
                <div className="relative inline-block w-12 h-6 transition duration-200 ease-in-out">
                    <input 
                        type="checkbox" 
                        id="enableToggle"
                        className="peer absolute opacity-0 w-0 h-0"
                        checked={settings.enabled}
                        onChange={e => setSettings({...settings, enabled: e.target.checked})}
                    />
                    <label 
                        htmlFor="enableToggle" 
                        className={`block w-12 h-6 rounded-full cursor-pointer transition-colors ${settings.enabled ? 'bg-green-500' : 'bg-slate-300'}`}
                    ></label>
                    <span className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform duration-200 ${settings.enabled ? 'translate-x-6' : ''}`}></span>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Commission Percentage (%)</label>
                    <div className="relative">
                        <input 
                            type="number" 
                            min="0" 
                            max="100"
                            className="w-full pl-4 pr-8 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            value={settings.commissionPercentage}
                            onChange={e => setSettings({...settings, commissionPercentage: Number(e.target.value)})}
                        />
                        <span className="absolute right-3 top-2 text-slate-400">%</span>
                    </div>
                </div>
                <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Cookie Duration (Days)</label>
                    <input 
                        type="number" 
                        min="1"
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                        value={settings.cookieDays}
                        onChange={e => setSettings({...settings, cookieDays: Number(e.target.value)})}
                    />
                </div>
            </div>

            <div>
                <div className="flex justify-between items-center mb-2">
                    <label className="block text-sm font-semibold text-slate-700">Program Terms / Description</label>
                    <button 
                        onClick={handleGenerateTerms}
                        disabled={loading}
                        className="text-indigo-600 text-xs font-medium flex items-center hover:bg-indigo-50 px-2 py-1 rounded transition-colors"
                    >
                        {loading ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Wand2 className="w-3 h-3 mr-1" />}
                        Generate with AI
                    </button>
                </div>
                <textarea 
                    rows={4}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700"
                    value={settings.terms}
                    onChange={e => setSettings({...settings, terms: e.target.value})}
                    placeholder="Join our affiliate program and earn rewards..."
                />
            </div>
        </div>
    </div>
  );

  const renderProcessing = () => (
    <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-slate-800">Processing Updates</h2>
            <p className="text-slate-500">Applying changes to {selectedPluginIds.size} products...</p>
        </div>

        <div className="bg-white rounded-xl shadow border border-slate-200 overflow-hidden">
            <div className="max-h-[60vh] overflow-y-auto divide-y divide-slate-100">
                {processingStatuses.map((item) => {
                    const plugin = plugins.find(p => p.id === item.pluginId);
                    return (
                        <div key={item.pluginId} className="flex items-center p-4">
                            <div className="mr-4">
                                {item.status === 'pending' && <div className="w-5 h-5 rounded-full border-2 border-slate-200"></div>}
                                {item.status === 'processing' && <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />}
                                {item.status === 'success' && <CheckCircle className="w-5 h-5 text-green-500" />}
                                {item.status === 'error' && <AlertCircle className="w-5 h-5 text-red-500" />}
                            </div>
                            <div className="flex-1">
                                <p className="font-medium text-slate-800">{plugin?.title || `Plugin ${item.pluginId}`}</p>
                                {item.status === 'error' && <p className="text-xs text-red-500">{item.message}</p>}
                            </div>
                            <span className="text-xs font-mono text-slate-400 uppercase">{item.status}</span>
                        </div>
                    );
                })}
            </div>
            {processingStatuses.every(s => s.status === 'success' || s.status === 'error') && (
                 <div className="p-4 bg-slate-50 border-t border-slate-200 text-center">
                    <button 
                        onClick={() => setStep(AppStep.SELECT_PRODUCTS)}
                        className="bg-slate-900 text-white px-6 py-2 rounded-lg font-medium hover:bg-slate-800"
                    >
                        Done
                    </button>
                 </div>
            )}
        </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">
        {/* Header */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                    <div className="bg-indigo-600 p-1.5 rounded-lg">
                        <Users className="w-5 h-5 text-white" />
                    </div>
                    <h1 className="text-lg font-bold text-slate-900">Freemius Bulk Affiliate Manager</h1>
                </div>
                <div className="flex items-center space-x-4 text-sm">
                    <div className={`flex items-center ${step === AppStep.CONNECT ? 'text-indigo-600 font-bold' : 'text-slate-400'}`}>
                        <span className="w-6 h-6 rounded-full border border-current flex items-center justify-center mr-2 text-xs">1</span>
                        Connect
                    </div>
                    <div className="w-8 h-px bg-slate-200"></div>
                    <div className={`flex items-center ${step === AppStep.SELECT_PRODUCTS ? 'text-indigo-600 font-bold' : 'text-slate-400'}`}>
                        <span className="w-6 h-6 rounded-full border border-current flex items-center justify-center mr-2 text-xs">2</span>
                        Select
                    </div>
                    <div className="w-8 h-px bg-slate-200"></div>
                    <div className={`flex items-center ${step === AppStep.CONFIGURE ? 'text-indigo-600 font-bold' : 'text-slate-400'}`}>
                        <span className="w-6 h-6 rounded-full border border-current flex items-center justify-center mr-2 text-xs">3</span>
                        Configure
                    </div>
                </div>
            </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
            {step === AppStep.CONNECT && renderConnect()}
            {step === AppStep.SELECT_PRODUCTS && renderSelectProducts()}
            {step === AppStep.CONFIGURE && renderConfigure()}
            {step === AppStep.PROCESSING && renderProcessing()}
        </main>
    </div>
  );
};

export default App;