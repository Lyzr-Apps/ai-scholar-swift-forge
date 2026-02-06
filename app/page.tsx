'use client'

import { useState } from 'react'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Loader2, Upload, FileText, Link as LinkIcon, AlertCircle, Copy, Check, ChevronDown, ChevronUp, ExternalLink, Download } from 'lucide-react'

// Agent IDs
const RESEARCH_COORDINATOR_ID = '6985b130a791e6e318b8e00e'

// TypeScript Interfaces based on response schemas
interface DocumentIngestion {
  title: string
  authors: string[]
  abstract: string
  sections: {
    section_name: string
    content: string
  }[]
  references: string[]
}

interface PaperUnderstanding {
  paper_structure: string
  key_claims: string[]
  methodology_pattern: string
  contribution_type: string
}

interface Summarization {
  problem_statement: string
  key_contributions: string[]
  methodology: string
  results: string
  limitations: string[]
  implications: string
}

interface PaperRecommendation {
  title: string
  authors: string[]
  year: string
  venue: string
  relevance_explanation: string
  link: string
}

interface QualityControl {
  citation_verification_status: string
  flagged_uncertainties: any[]
  coherence_score: string
}

interface AnalysisResult {
  document?: DocumentIngestion
  understanding?: PaperUnderstanding
  summary?: Summarization
  recommendations?: PaperRecommendation[]
  quality?: QualityControl
  raw_response?: string
}

export default function Home() {
  // Input state
  const [inputMode, setInputMode] = useState<'upload' | 'doi' | 'arxiv'>('upload')
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [doiInput, setDoiInput] = useState('')
  const [arxivInput, setArxivInput] = useState('')
  const [customPrompt, setCustomPrompt] = useState('')

  // Preview state
  const [paperPreview, setPaperPreview] = useState<{ title: string; authors: string; abstract: string } | null>(null)

  // Analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisProgress, setAnalysisProgress] = useState('')
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  // UI state
  const [activeResultTab, setActiveResultTab] = useState('summary')
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['problem', 'contributions', 'methodology', 'results', 'limitations', 'implications']))
  const [copiedStates, setCopiedStates] = useState<{ [key: string]: boolean }>({})

  // File upload handler
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.type !== 'application/pdf') {
      setError('Please upload a PDF file')
      return
    }

    if (file.size > 50 * 1024 * 1024) {
      setError('File size must be less than 50MB')
      return
    }

    setUploadedFile(file)
    setError(null)
    setPaperPreview(null)
  }

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()

    const file = e.dataTransfer.files[0]
    if (!file) return

    if (file.type !== 'application/pdf') {
      setError('Please upload a PDF file')
      return
    }

    if (file.size > 50 * 1024 * 1024) {
      setError('File size must be less than 50MB')
      return
    }

    setUploadedFile(file)
    setError(null)
    setPaperPreview(null)
  }

  // DOI validation
  const isValidDOI = (doi: string): boolean => {
    const doiRegex = /^10\.\d{4,}\/\S+$/
    return doiRegex.test(doi)
  }

  // arXiv validation
  const isValidArxiv = (arxiv: string): boolean => {
    const arxivRegex = /^(\d{4}\.\d{4,5})|((https?:\/\/)?(arxiv\.org\/abs\/)?\d{4}\.\d{4,5})$/
    return arxivRegex.test(arxiv)
  }

  // Check if analysis can start
  const canAnalyze = (): boolean => {
    if (inputMode === 'upload') return uploadedFile !== null
    if (inputMode === 'doi') return isValidDOI(doiInput)
    if (inputMode === 'arxiv') return isValidArxiv(arxivInput)
    return false
  }

  // Handle analysis
  const handleAnalyze = async () => {
    setIsAnalyzing(true)
    setError(null)
    setAnalysisResult(null)
    setAnalysisProgress('Preparing analysis...')

    try {
      let message = ''
      let assetIds: string[] = []

      // Prepare message based on input mode
      if (inputMode === 'upload' && uploadedFile) {
        setAnalysisProgress('Uploading document...')
        const uploadResult = await uploadFiles(uploadedFile)

        if (!uploadResult.success) {
          throw new Error(uploadResult.error || 'Failed to upload file')
        }

        assetIds = uploadResult.asset_ids
        message = `Analyze this research paper${customPrompt ? ` with focus on: ${customPrompt}` : ''}`
      } else if (inputMode === 'doi') {
        message = `Analyze the research paper with DOI: ${doiInput}${customPrompt ? `. Focus on: ${customPrompt}` : ''}`
      } else if (inputMode === 'arxiv') {
        const arxivId = arxivInput.replace(/https?:\/\/(arxiv\.org\/abs\/)?/, '')
        message = `Analyze the arXiv paper: ${arxivId}${customPrompt ? `. Focus on: ${customPrompt}` : ''}`
      }

      // Call Research Coordinator
      setAnalysisProgress('Parsing document...')
      const result = await callAIAgent(message, RESEARCH_COORDINATOR_ID, { assets: assetIds })

      if (!result.success) {
        throw new Error(result.error || 'Analysis failed')
      }

      // Simulate progress phases
      const phases = [
        'Understanding structure...',
        'Generating summary...',
        'Finding related papers...',
        'Verifying quality...',
        'Finalizing analysis...'
      ]

      for (const phase of phases) {
        setAnalysisProgress(phase)
        await new Promise(resolve => setTimeout(resolve, 500))
      }

      // Parse the response
      const analysisData: AnalysisResult = {
        raw_response: result.response.result?.response || JSON.stringify(result.response.result)
      }

      // Try to extract structured data from response
      const resultData = result.response.result?.data || result.response.result

      if (resultData) {
        // Extract document ingestion data
        if (resultData.document || resultData.title) {
          analysisData.document = {
            title: resultData.document?.title || resultData.title || 'Unknown Title',
            authors: resultData.document?.authors || resultData.authors || [],
            abstract: resultData.document?.abstract || resultData.abstract || '',
            sections: resultData.document?.sections || resultData.sections || [],
            references: resultData.document?.references || resultData.references || []
          }
        }

        // Extract understanding data
        if (resultData.understanding) {
          analysisData.understanding = resultData.understanding
        }

        // Extract summary data
        if (resultData.summary) {
          analysisData.summary = resultData.summary
        }

        // Extract recommendations
        if (resultData.recommendations) {
          analysisData.recommendations = resultData.recommendations
        }

        // Extract quality control
        if (resultData.quality) {
          analysisData.quality = resultData.quality
        }
      }

      setAnalysisResult(analysisData)
      setAnalysisProgress('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred during analysis')
      setAnalysisProgress('')
    } finally {
      setIsAnalyzing(false)
    }
  }

  // Toggle section expansion
  const toggleSection = (section: string) => {
    setExpandedSections(prev => {
      const newSet = new Set(prev)
      if (newSet.has(section)) {
        newSet.delete(section)
      } else {
        newSet.add(section)
      }
      return newSet
    })
  }

  // Copy to clipboard
  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedStates(prev => ({ ...prev, [key]: true }))
      setTimeout(() => {
        setCopiedStates(prev => ({ ...prev, [key]: false }))
      }, 2000)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  // Export all results
  const handleExportAll = () => {
    if (!analysisResult) return

    const fullText = `
RESEARCH PAPER ANALYSIS
=======================

${analysisResult.document ? `
TITLE: ${analysisResult.document.title}
AUTHORS: ${analysisResult.document.authors.join(', ')}

ABSTRACT:
${analysisResult.document.abstract}
` : ''}

${analysisResult.summary ? `
PROBLEM STATEMENT:
${analysisResult.summary.problem_statement}

KEY CONTRIBUTIONS:
${analysisResult.summary.key_contributions.map((c, i) => `${i + 1}. ${c}`).join('\n')}

METHODOLOGY:
${analysisResult.summary.methodology}

RESULTS:
${analysisResult.summary.results}

LIMITATIONS:
${analysisResult.summary.limitations.map((l, i) => `${i + 1}. ${l}`).join('\n')}

IMPLICATIONS:
${analysisResult.summary.implications}
` : ''}

${analysisResult.recommendations && analysisResult.recommendations.length > 0 ? `
RECOMMENDED PAPERS:
${analysisResult.recommendations.map((r, i) => `
${i + 1}. ${r.title}
   Authors: ${r.authors.join(', ')}
   Year: ${r.year} | Venue: ${r.venue}
   Relevance: ${r.relevance_explanation}
   Link: ${r.link}
`).join('\n')}
` : ''}
`.trim()

    handleCopy(fullText, 'all')
  }

  // Reset function
  const handleNewAnalysis = () => {
    setUploadedFile(null)
    setDoiInput('')
    setArxivInput('')
    setCustomPrompt('')
    setPaperPreview(null)
    setAnalysisResult(null)
    setError(null)
    setAnalysisProgress('')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1a1f36] via-[#1a1f36] to-[#0f1219]">
      {/* Header */}
      <header className="border-b border-gray-800 bg-[#1a1f36]/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#c9a227] to-[#a68920] flex items-center justify-center">
              <FileText className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">ResearchLens AI</h1>
              <p className="text-xs text-gray-400">Research Paper Analysis Platform</p>
            </div>
          </div>
          {analysisResult && (
            <Button onClick={handleNewAnalysis} variant="outline" className="border-[#c9a227] text-[#c9a227] hover:bg-[#c9a227] hover:text-white">
              New Analysis
            </Button>
          )}
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-6xl">
        {!analysisResult ? (
          // Input Screen
          <div className="space-y-6">
            <Card className="bg-white/5 border-gray-700">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Upload className="w-5 h-5 text-[#c9a227]" />
                  Upload Research Paper
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Input Mode Tabs */}
                <Tabs value={inputMode} onValueChange={(v) => setInputMode(v as any)} className="w-full">
                  <TabsList className="grid w-full grid-cols-3 bg-gray-800">
                    <TabsTrigger value="upload" className="data-[state=active]:bg-[#c9a227] data-[state=active]:text-white">
                      <Upload className="w-4 h-4 mr-2" />
                      Upload PDF
                    </TabsTrigger>
                    <TabsTrigger value="doi" className="data-[state=active]:bg-[#c9a227] data-[state=active]:text-white">
                      <LinkIcon className="w-4 h-4 mr-2" />
                      Enter DOI
                    </TabsTrigger>
                    <TabsTrigger value="arxiv" className="data-[state=active]:bg-[#c9a227] data-[state=active]:text-white">
                      <FileText className="w-4 h-4 mr-2" />
                      arXiv URL
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="upload" className="mt-4">
                    <div
                      onDragOver={handleDragOver}
                      onDrop={handleDrop}
                      className="border-2 border-dashed border-gray-600 rounded-lg p-8 text-center hover:border-[#c9a227] transition-colors cursor-pointer"
                      onClick={() => document.getElementById('file-upload')?.click()}
                    >
                      <input
                        id="file-upload"
                        type="file"
                        accept=".pdf"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                      {uploadedFile ? (
                        <div className="space-y-2">
                          <FileText className="w-12 h-12 text-[#c9a227] mx-auto" />
                          <p className="text-white font-medium">{uploadedFile.name}</p>
                          <p className="text-gray-400 text-sm">{(uploadedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <Upload className="w-12 h-12 text-gray-400 mx-auto" />
                          <p className="text-white">Drag and drop your PDF here</p>
                          <p className="text-gray-400 text-sm">or click to browse (max 50MB)</p>
                        </div>
                      )}
                    </div>
                  </TabsContent>

                  <TabsContent value="doi" className="mt-4">
                    <div className="space-y-2">
                      <Input
                        placeholder="10.1234/example.doi"
                        value={doiInput}
                        onChange={(e) => setDoiInput(e.target.value)}
                        className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-500"
                      />
                      {doiInput && !isValidDOI(doiInput) && (
                        <p className="text-red-400 text-sm flex items-center gap-1">
                          <AlertCircle className="w-4 h-4" />
                          Invalid DOI format (expected: 10.xxxx/xxxxx)
                        </p>
                      )}
                    </div>
                  </TabsContent>

                  <TabsContent value="arxiv" className="mt-4">
                    <div className="space-y-2">
                      <Input
                        placeholder="2301.12345 or https://arxiv.org/abs/2301.12345"
                        value={arxivInput}
                        onChange={(e) => setArxivInput(e.target.value)}
                        className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-500"
                      />
                      {arxivInput && !isValidArxiv(arxivInput) && (
                        <p className="text-red-400 text-sm flex items-center gap-1">
                          <AlertCircle className="w-4 h-4" />
                          Invalid arXiv format
                        </p>
                      )}
                    </div>
                  </TabsContent>
                </Tabs>

                {/* Custom Prompt */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-300">
                    Custom Analysis Focus (Optional)
                  </label>
                  <Textarea
                    placeholder="E.g., Focus on methodology limitations, compare with prior work, analyze statistical significance..."
                    value={customPrompt}
                    onChange={(e) => {
                      if (e.target.value.length <= 500) {
                        setCustomPrompt(e.target.value)
                      }
                    }}
                    className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-500 min-h-[100px]"
                  />
                  <p className="text-xs text-gray-400 text-right">{customPrompt.length}/500</p>
                </div>

                {/* Error Display */}
                {error && (
                  <div className="bg-red-500/10 border border-red-500 rounded-lg p-4 flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-red-400 font-medium">Error</p>
                      <p className="text-red-300 text-sm">{error}</p>
                    </div>
                  </div>
                )}

                {/* Analyze Button */}
                <Button
                  onClick={handleAnalyze}
                  disabled={!canAnalyze() || isAnalyzing}
                  className="w-full bg-[#c9a227] hover:bg-[#a68920] text-white font-semibold py-6 text-lg"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      {analysisProgress || 'Analyzing...'}
                    </>
                  ) : (
                    <>
                      <FileText className="w-5 h-5 mr-2" />
                      Analyze Paper
                    </>
                  )}
                </Button>

                {/* Progress Indicator */}
                {isAnalyzing && (
                  <div className="space-y-2">
                    <div className="w-full bg-gray-700 rounded-full h-2 overflow-hidden">
                      <div className="h-full bg-[#c9a227] animate-pulse" style={{ width: '100%' }} />
                    </div>
                    <div className="flex justify-between text-xs text-gray-400">
                      <span>Parsing</span>
                      <span>Understanding</span>
                      <span>Summarizing</span>
                      <span>Recommendations</span>
                      <span>Verifying</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        ) : (
          // Results Screen
          <div className="space-y-6">
            {/* Paper Header */}
            {analysisResult.document && (
              <Card className="bg-white/5 border-gray-700">
                <CardContent className="pt-6 space-y-4">
                  <div>
                    <h2 className="text-2xl font-bold text-white mb-2">{analysisResult.document.title}</h2>
                    <p className="text-gray-400">{analysisResult.document.authors.join(', ')}</p>
                  </div>
                  {analysisResult.document.abstract && (
                    <div className="bg-gray-800/50 rounded-lg p-4">
                      <p className="text-sm font-semibold text-[#c9a227] mb-2">Abstract</p>
                      <p className="text-gray-300 text-sm">{analysisResult.document.abstract}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Quality Alerts */}
            {analysisResult.quality && analysisResult.quality.flagged_uncertainties.length > 0 && (
              <div className="bg-yellow-500/10 border border-yellow-500 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" />
                  <div className="space-y-2 flex-1">
                    <p className="text-yellow-400 font-medium">Uncertainty Flagged</p>
                    {analysisResult.quality.flagged_uncertainties.map((uncertainty, idx) => (
                      <p key={idx} className="text-yellow-300 text-sm">{String(uncertainty)}</p>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Export Actions */}
            <div className="flex gap-3">
              <Button
                onClick={handleExportAll}
                variant="outline"
                className="border-[#c9a227] text-[#c9a227] hover:bg-[#c9a227] hover:text-white"
              >
                {copiedStates['all'] ? (
                  <>
                    <Check className="w-4 h-4 mr-2" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 mr-2" />
                    Copy All
                  </>
                )}
              </Button>
            </div>

            {/* Results Tabs */}
            <Tabs value={activeResultTab} onValueChange={setActiveResultTab}>
              <TabsList className="grid w-full grid-cols-3 bg-gray-800">
                <TabsTrigger value="summary" className="data-[state=active]:bg-[#c9a227] data-[state=active]:text-white">
                  Summary
                </TabsTrigger>
                <TabsTrigger value="takeaways" className="data-[state=active]:bg-[#c9a227] data-[state=active]:text-white">
                  Key Takeaways
                </TabsTrigger>
                <TabsTrigger value="recommendations" className="data-[state=active]:bg-[#c9a227] data-[state=active]:text-white">
                  Recommended Papers
                </TabsTrigger>
              </TabsList>

              {/* Summary Tab */}
              <TabsContent value="summary" className="mt-4 space-y-4">
                {analysisResult.summary ? (
                  <>
                    {/* Problem Statement */}
                    <Card className="bg-white/5 border-gray-700">
                      <CardHeader
                        className="cursor-pointer hover:bg-white/5 transition-colors"
                        onClick={() => toggleSection('problem')}
                      >
                        <CardTitle className="text-white flex items-center justify-between">
                          <span>Problem Statement</span>
                          {expandedSections.has('problem') ? (
                            <ChevronUp className="w-5 h-5 text-[#c9a227]" />
                          ) : (
                            <ChevronDown className="w-5 h-5 text-[#c9a227]" />
                          )}
                        </CardTitle>
                      </CardHeader>
                      {expandedSections.has('problem') && (
                        <CardContent>
                          <p className="text-gray-300">{analysisResult.summary.problem_statement}</p>
                        </CardContent>
                      )}
                    </Card>

                    {/* Key Contributions */}
                    <Card className="bg-white/5 border-gray-700">
                      <CardHeader
                        className="cursor-pointer hover:bg-white/5 transition-colors"
                        onClick={() => toggleSection('contributions')}
                      >
                        <CardTitle className="text-white flex items-center justify-between">
                          <span>Key Contributions</span>
                          {expandedSections.has('contributions') ? (
                            <ChevronUp className="w-5 h-5 text-[#c9a227]" />
                          ) : (
                            <ChevronDown className="w-5 h-5 text-[#c9a227]" />
                          )}
                        </CardTitle>
                      </CardHeader>
                      {expandedSections.has('contributions') && (
                        <CardContent>
                          <ol className="list-decimal list-inside space-y-2">
                            {analysisResult.summary.key_contributions.map((contribution, idx) => (
                              <li key={idx} className="text-gray-300">{contribution}</li>
                            ))}
                          </ol>
                        </CardContent>
                      )}
                    </Card>

                    {/* Methodology */}
                    <Card className="bg-white/5 border-gray-700">
                      <CardHeader
                        className="cursor-pointer hover:bg-white/5 transition-colors"
                        onClick={() => toggleSection('methodology')}
                      >
                        <CardTitle className="text-white flex items-center justify-between">
                          <span>Methodology</span>
                          {expandedSections.has('methodology') ? (
                            <ChevronUp className="w-5 h-5 text-[#c9a227]" />
                          ) : (
                            <ChevronDown className="w-5 h-5 text-[#c9a227]" />
                          )}
                        </CardTitle>
                      </CardHeader>
                      {expandedSections.has('methodology') && (
                        <CardContent>
                          <p className="text-gray-300 whitespace-pre-wrap">{analysisResult.summary.methodology}</p>
                        </CardContent>
                      )}
                    </Card>

                    {/* Results */}
                    <Card className="bg-white/5 border-gray-700">
                      <CardHeader
                        className="cursor-pointer hover:bg-white/5 transition-colors"
                        onClick={() => toggleSection('results')}
                      >
                        <CardTitle className="text-white flex items-center justify-between">
                          <span>Results</span>
                          {expandedSections.has('results') ? (
                            <ChevronUp className="w-5 h-5 text-[#c9a227]" />
                          ) : (
                            <ChevronDown className="w-5 h-5 text-[#c9a227]" />
                          )}
                        </CardTitle>
                      </CardHeader>
                      {expandedSections.has('results') && (
                        <CardContent>
                          <p className="text-gray-300 whitespace-pre-wrap">{analysisResult.summary.results}</p>
                        </CardContent>
                      )}
                    </Card>

                    {/* Limitations */}
                    <Card className="bg-white/5 border-gray-700">
                      <CardHeader
                        className="cursor-pointer hover:bg-white/5 transition-colors"
                        onClick={() => toggleSection('limitations')}
                      >
                        <CardTitle className="text-white flex items-center justify-between">
                          <span>Limitations</span>
                          {expandedSections.has('limitations') ? (
                            <ChevronUp className="w-5 h-5 text-[#c9a227]" />
                          ) : (
                            <ChevronDown className="w-5 h-5 text-[#c9a227]" />
                          )}
                        </CardTitle>
                      </CardHeader>
                      {expandedSections.has('limitations') && (
                        <CardContent>
                          <ul className="list-disc list-inside space-y-2">
                            {analysisResult.summary.limitations.map((limitation, idx) => (
                              <li key={idx} className="text-gray-300">{limitation}</li>
                            ))}
                          </ul>
                        </CardContent>
                      )}
                    </Card>

                    {/* Implications */}
                    <Card className="bg-white/5 border-gray-700">
                      <CardHeader
                        className="cursor-pointer hover:bg-white/5 transition-colors"
                        onClick={() => toggleSection('implications')}
                      >
                        <CardTitle className="text-white flex items-center justify-between">
                          <span>Implications</span>
                          {expandedSections.has('implications') ? (
                            <ChevronUp className="w-5 h-5 text-[#c9a227]" />
                          ) : (
                            <ChevronDown className="w-5 h-5 text-[#c9a227]" />
                          )}
                        </CardTitle>
                      </CardHeader>
                      {expandedSections.has('implications') && (
                        <CardContent>
                          <p className="text-gray-300 whitespace-pre-wrap">{analysisResult.summary.implications}</p>
                        </CardContent>
                      )}
                    </Card>
                  </>
                ) : (
                  <Card className="bg-white/5 border-gray-700">
                    <CardContent className="pt-6">
                      <p className="text-gray-400 text-center">
                        {analysisResult.raw_response || 'Analysis completed. No structured summary available.'}
                      </p>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              {/* Takeaways Tab */}
              <TabsContent value="takeaways" className="mt-4">
                <Card className="bg-white/5 border-gray-700">
                  <CardHeader>
                    <CardTitle className="text-white">Key Takeaways</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {analysisResult.understanding?.key_claims && analysisResult.understanding.key_claims.length > 0 ? (
                      analysisResult.understanding.key_claims.map((claim, idx) => (
                        <div key={idx} className="bg-gray-800/50 rounded-lg p-4 space-y-2">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-[#c9a227] font-bold">#{idx + 1}</span>
                                <span className="text-xs px-2 py-1 bg-blue-500/20 text-blue-300 rounded">
                                  {analysisResult.understanding.contribution_type || 'Theoretical'}
                                </span>
                              </div>
                              <p className="text-gray-300">{claim}</p>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleCopy(claim, `claim-${idx}`)}
                              className="text-gray-400 hover:text-white"
                            >
                              {copiedStates[`claim-${idx}`] ? (
                                <Check className="w-4 h-4" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </Button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-gray-400 text-center py-8">
                        No key takeaways available. The analysis may still be processing.
                      </p>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Recommendations Tab */}
              <TabsContent value="recommendations" className="mt-4">
                <div className="space-y-4">
                  {analysisResult.recommendations && analysisResult.recommendations.length > 0 ? (
                    analysisResult.recommendations.map((paper, idx) => (
                      <Card key={idx} className="bg-white/5 border-gray-700 hover:border-[#c9a227] transition-colors">
                        <CardContent className="pt-6 space-y-3">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1">
                              <h3 className="text-lg font-semibold text-white mb-2">{paper.title}</h3>
                              <div className="flex flex-wrap gap-2 text-sm text-gray-400 mb-3">
                                <span>{paper.authors.join(', ')}</span>
                                <span>•</span>
                                <span>{paper.year}</span>
                                <span>•</span>
                                <span className="text-[#c9a227]">{paper.venue}</span>
                              </div>
                              <p className="text-gray-300 text-sm mb-3">{paper.relevance_explanation}</p>
                              {paper.link && (
                                <a
                                  href={paper.link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-2 text-[#c9a227] hover:text-[#a68920] text-sm"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                  View Paper
                                </a>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  ) : (
                    <Card className="bg-white/5 border-gray-700">
                      <CardContent className="pt-6">
                        <p className="text-gray-400 text-center py-8">
                          No paper recommendations available.
                        </p>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </TabsContent>
            </Tabs>

            {/* Quality Score */}
            {analysisResult.quality && (
              <Card className="bg-white/5 border-gray-700">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-400">Quality Score</p>
                      <p className="text-2xl font-bold text-white capitalize">{analysisResult.quality.coherence_score}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-400">Citation Status</p>
                      <p className="text-lg font-semibold text-[#c9a227] capitalize">{analysisResult.quality.citation_verification_status}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
