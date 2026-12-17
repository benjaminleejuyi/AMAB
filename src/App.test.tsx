import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'

describe('AMA board', () => {
  const idToken = `x.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, 'cognito:groups': ['Admins'] }))}.x`
  beforeEach(() => {
    vi.unstubAllGlobals()
    window.__AMA_BOARD_CONFIG__ = { appSyncEndpoint: 'https://appsync.example/graphql', appSyncApiKey: 'test-key' }
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (_url: string, options: RequestInit) => {
      const query = JSON.parse(String(options.body)).query as string
      const question = { id: 'q1', boardId: 'all-company', body: 'What should we focus on?', authorDisplayName: 'Helpful Heron', category: 'Strategy', status: 'OPEN', upvotes: 4, downvotes: 0, comments: [], createdAt: new Date().toISOString() }
      const data = query.includes('query Board') ? { getBoard: { id: 'all-company', title: 'Ask the leadership team', description: 'Demo', visibility: 'PUBLIC', postingPolicy: 'ANYONE', votingMode: 'UP_DOWN', commentsEnabled: true, visibleVoteTotals: true, anonymousPosting: true, categories: ['Strategy', 'Product', 'Culture', 'People'], canModerate: Boolean(sessionStorage.getItem('ama-board-session')) } }
        : query.includes('query Questions') ? { listQuestions: { items: [question] } }
          : query.includes('mutation Post') ? { createQuestion: { ...question, id: 'new-question', body: JSON.parse(String(options.body)).variables.input.body } }
            : query.includes('mutation Present') ? { selectQuestion: { id: 'all-company', presentedQuestionId: 'q1' } }
              : query.includes('mutation OfficialReply') ? { addOfficialReply: { id: 'q1', status: 'ANSWERED', officialReply: { body: JSON.parse(String(options.body)).variables.input.body, authorDisplayName: 'admin@example.com', createdAt: new Date().toISOString() } } }
              : query.includes('mutation MarkAnswered') ? { markQuestionAnswered: { id: JSON.parse(String(options.body)).variables.questionId, boardId: 'all-company', status: 'ANSWERED' } }
              : query.includes('mutation UpdateCategory') ? { updateQuestionCategory: { id: JSON.parse(String(options.body)).variables.questionId, boardId: 'all-company', category: JSON.parse(String(options.body)).variables.category, status: 'OPEN' } }
              : query.includes('mutation DeleteQuestion') ? { deleteQuestion: { id: JSON.parse(String(options.body)).variables.questionId, boardId: 'all-company', status: 'OPEN' } }
              : query.includes('query ListBoards') ? { listBoards: [] }
                : query.includes('query ListUsers') ? { listUsers: [{ userId: 'admin-id', email: 'admin@example.com', status: 'CONFIRMED', enabled: true, isAdmin: true, moderatedBoardIds: [] }, { userId: 'member-id', email: 'member@example.com', status: 'FORCE_CHANGE_PASSWORD', enabled: true, isAdmin: false, moderatedBoardIds: ['all-company'] }] }
                  : query.includes('mutation InviteOrganizationUser') ? { inviteOrganizationUser: { userId: 'new-id', email: JSON.parse(String(options.body)).variables.email, status: 'FORCE_CHANGE_PASSWORD', enabled: true, isAdmin: false, moderatedBoardIds: [] } }
                : query.includes('query Org') ? { getOrganizationSettings: { organizationName: 'Anyhow Only', defaultVisibility: 'UNLISTED', defaultVotingMode: 'UP_DOWN', membersCanCreateBoards: false } }
                  : query.includes('query Me') ? { getMySettings: { userId: 'admin', defaultIdentity: 'ASK' } }
                    : {}
      return { ok: true, json: async () => ({ data }) }
    }))
    window.history.replaceState({}, '', '/')
    window.scrollTo = vi.fn()
    sessionStorage.clear()
  })
  afterEach(() => { cleanup(); vi.useRealTimers() })

  it('shows a product landing page at the root', () => {
    render(<App />)
    expect(screen.getByText(/give every question/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /AMA Board/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /log in/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /create your board/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /explore the interactive demo/i })).toBeInTheDocument()
  })

  it('opens a self-contained interactive demo from the landing page', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /explore the interactive demo/i }))
    expect(window.location.pathname).toBe('/boards/demo')
    expect(screen.getByText(/changes reset when you leave/i)).toBeInTheDocument()
    expect(screen.getByText(/three most important bets/i)).toBeInTheDocument()
  })

  it('posts a new pseudonymous question', async () => {
    window.history.replaceState({}, '', '/boards/all-company')
    render(<App />)
    await screen.findByText('What should we focus on?')
    fireEvent.click(screen.getByRole('button', { name: /ask a question/i }))
    expect(screen.getByText(/you’ll appear as/i).textContent).toMatch(/You’ll appear as [A-Z][a-z]+ [A-Z][a-z]+/)
    expect(screen.queryByText(/Guest [0-9A-F]{6}/i)).not.toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText('What would you like to ask?'), { target: { value: 'Can we have a volunteering day?' } })
    fireEvent.click(screen.getByRole('button', { name: /post question/i }))
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([, options]) => {
      const request = JSON.parse(String(options?.body))
      return request.query.includes('mutation Post') && request.variables.input.body === 'Can we have a volunteering day?'
    })).toBe(true))
  })

  it('opens presentation mode for a question', async () => {
    window.history.replaceState({}, '', '/boards/all-company')
    sessionStorage.setItem('ama-board-session', JSON.stringify({ accessToken: 'access', idToken, email: 'admin@example.com', groups: ['Admins'] }))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: /^present$/i }))
    expect(await screen.findByRole('dialog', { name: 'Presentation mode' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /end presentation/i })).toBeInTheDocument()
  })

  it('opens sharing options with a copyable URL and QR code', async () => {
    window.history.replaceState({}, '', '/boards/all-company')
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^share$/i }))
    expect(screen.getByRole('dialog', { name: /share this board/i })).toBeInTheDocument()
    expect(screen.getByDisplayValue('http://localhost:3000/boards/all-company')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /qr code for .*all-company/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /download qr code/i })).toBeInTheDocument()
  })

  it('shows status filters without fabricated board event metadata', async () => {
    window.history.replaceState({}, '', '/boards/all-company')
    render(<App />)
    expect(await screen.findByRole('button', { name: 'Unanswered' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Archived' })).toBeInTheDocument()
    expect(screen.queryByText(/hosted by/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/128 participants/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/friday, 2:00 pm/i)).not.toBeInTheDocument()
  })

  it('lets an administrator post a separate official reply and closes the question', async () => {
    window.history.replaceState({}, '', '/boards/all-company')
    sessionStorage.setItem('ama-board-session', JSON.stringify({ accessToken: 'access', idToken, email: 'admin@example.com', groups: ['Admins'] }))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: /official reply/i }))
    fireEvent.change(screen.getByPlaceholderText(/official response/i), { target: { value: 'Leadership has approved the proposal.' } })
    fireEvent.click(screen.getByRole('button', { name: /post reply and close/i }))
    expect(await screen.findByText('Leadership has approved the proposal.')).toBeInTheDocument()
    expect(screen.getByText(/this question is closed/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Archived' }))
    expect(screen.getByText('Leadership has approved the proposal.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Unanswered' }))
    expect(screen.queryByText('Leadership has approved the proposal.')).not.toBeInTheDocument()
  })

  it('lets an administrator mark a question answered without an official reply', async () => {
    window.history.replaceState({}, '', '/boards/all-company')
    sessionStorage.setItem('ama-board-session', JSON.stringify({ accessToken: 'access', idToken, email: 'admin@example.com', groups: ['Admins'] }))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: /^mark as answered$/i }))
    expect(await screen.findByText(/marked as answered/i)).toBeInTheDocument()
    expect(vi.mocked(fetch).mock.calls.some(([, options]) => String(options?.body).includes('mutation MarkAnswered'))).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Archived' }))
    expect(screen.getByText(/marked as answered/i)).toBeInTheDocument()
  })

  it('lets an administrator recategorize a question', async () => {
    window.history.replaceState({}, '', '/boards/all-company')
    sessionStorage.setItem('ama-board-session', JSON.stringify({ accessToken: 'access', idToken, email: 'admin@example.com', groups: ['Admins'] }))
    render(<App />)
    const category = await screen.findByLabelText('Question category')
    fireEvent.change(category, { target: { value: 'Product' } })
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([, options]) => {
      const request = JSON.parse(String(options?.body))
      return request.query.includes('mutation UpdateCategory') && request.variables.category === 'Product'
    })).toBe(true))
    expect(category).toHaveValue('Product')
  })

  it('polls the board while the tab is visible', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    window.history.replaceState({}, '', '/boards/all-company')
    render(<App />)
    await screen.findByText('What should we focus on?')
    const questionsCalls = () => vi.mocked(fetch).mock.calls.filter(([, options]) => String(options?.body).includes('query Questions')).length
    const before = questionsCalls()
    await vi.advanceTimersByTimeAsync(5_000)
    expect(questionsCalls()).toBeGreaterThan(before)
    vi.useRealTimers()
  })

  it('shows relative question timestamps instead of a fixed 18 min ago label', async () => {
    window.history.replaceState({}, '', '/boards/all-company')
    render(<App />)
    expect(await screen.findByText('What should we focus on?')).toBeInTheDocument()
    expect(screen.getByText(/just now|min ago|hour ago|hours ago|day ago|days ago/i)).toBeInTheDocument()
    expect(screen.queryByText('18 min ago')).not.toBeInTheDocument()
  })

  it('shows upvote and downvote controls when the board allows both', async () => {
    window.history.replaceState({}, '', '/boards/all-company')
    render(<App />)
    expect(await screen.findByRole('button', { name: 'Upvote' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Downvote' })).toBeInTheDocument()
  })

  it('hides the downvote control when the board is upvote-only', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (_url: string, options: RequestInit) => {
      const query = JSON.parse(String(options.body)).query as string
      const question = { id: 'q1', boardId: 'all-company', body: 'What should we focus on?', authorDisplayName: 'Helpful Heron', category: 'Strategy', status: 'OPEN', upvotes: 4, downvotes: 0, comments: [], createdAt: new Date().toISOString() }
      const data = query.includes('query Board') ? { getBoard: { id: 'all-company', title: 'Ask the leadership team', description: 'Demo', visibility: 'PUBLIC', postingPolicy: 'ANYONE', votingMode: 'UPVOTE', commentsEnabled: true, visibleVoteTotals: true, anonymousPosting: true, categories: ['Strategy', 'Product', 'Culture', 'People'], canModerate: false } }
        : query.includes('query Questions') ? { listQuestions: { items: [question] } }
          : {}
      return { ok: true, json: async () => ({ data }) }
    }))
    window.history.replaceState({}, '', '/boards/all-company')
    render(<App />)
    expect(await screen.findByRole('button', { name: 'Upvote' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Downvote' })).not.toBeInTheDocument()
  })

  it('hides vote controls when voting is disabled on the board', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (_url: string, options: RequestInit) => {
      const query = JSON.parse(String(options.body)).query as string
      const question = { id: 'q1', boardId: 'all-company', body: 'What should we focus on?', authorDisplayName: 'Helpful Heron', category: 'Strategy', status: 'OPEN', upvotes: 4, downvotes: 0, comments: [], createdAt: new Date().toISOString() }
      const data = query.includes('query Board') ? { getBoard: { id: 'all-company', title: 'Ask the leadership team', description: 'Demo', visibility: 'PUBLIC', postingPolicy: 'ANYONE', votingMode: 'NONE', commentsEnabled: true, visibleVoteTotals: true, anonymousPosting: true, categories: ['Strategy', 'Product', 'Culture', 'People'], canModerate: false } }
        : query.includes('query Questions') ? { listQuestions: { items: [question] } }
          : {}
      return { ok: true, json: async () => ({ data }) }
    }))
    window.history.replaceState({}, '', '/boards/all-company')
    render(<App />)
    expect(await screen.findByText('What should we focus on?')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Upvote' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Downvote' })).not.toBeInTheDocument()
  })

  it('lets an administrator delete a question from the options menu', async () => {
    window.history.replaceState({}, '', '/boards/all-company')
    sessionStorage.setItem('ama-board-session', JSON.stringify({ accessToken: 'access', idToken, email: 'admin@example.com', groups: ['Admins'] }))
    render(<App />)
    expect(await screen.findByText('What should we focus on?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /question options/i }))
    fireEvent.click(screen.getByRole('menuitem', { name: /delete question/i }))
    fireEvent.click(screen.getByRole('button', { name: /^delete question$/i }))
    await waitFor(() => expect(screen.queryByText('What should we focus on?')).not.toBeInTheDocument())
    expect(vi.mocked(fetch).mock.calls.some(([, options]) => String(options?.body).includes('mutation DeleteQuestion'))).toBe(true)
  })

  it('offers configurable PDF export to administrators', async () => {
    window.history.replaceState({}, '', '/boards/all-company')
    sessionStorage.setItem('ama-board-session', JSON.stringify({ accessToken: 'access', idToken, email: 'admin@example.com', groups: ['Admins'] }))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: /export pdf/i }))
    expect(screen.getByRole('dialog', { name: /export official report/i })).toBeInTheDocument()
    expect(screen.getByLabelText('Comments')).toBeChecked()
    expect(screen.getByLabelText('Upvotes and downvotes')).toBeChecked()
  })

  it('signs in through Cognito and opens a board', async () => {
    window.__AMA_BOARD_CONFIG__ = { region: 'ap-southeast-1', userPoolClientId: 'client-id' }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ AuthenticationResult: { AccessToken: 'access', IdToken: idToken } }) }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /log in/i }))
    fireEvent.change(screen.getByPlaceholderText('you@company.com'), { target: { value: 'admin@example.com' } })
    fireEvent.change(screen.getByPlaceholderText('••••••••••••'), { target: { value: 'secret-password' } })
    fireEvent.click(screen.getByRole('button', { name: /continue/i }))
    await waitFor(() => expect(window.location.pathname).toBe('/admin'))
  })

  it('explains and validates every permanent password requirement', async () => {
    window.__AMA_BOARD_CONFIG__ = { region: 'ap-southeast-1', userPoolClientId: 'client-id' }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ChallengeName: 'NEW_PASSWORD_REQUIRED', Session: 'challenge' }) }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /log in/i }))
    fireEvent.change(screen.getByPlaceholderText('you@company.com'), { target: { value: 'admin@example.com' } })
    fireEvent.change(screen.getByPlaceholderText('••••••••••••'), { target: { value: 'temporary-password' } })
    fireEvent.click(screen.getByRole('button', { name: /continue/i }))
    expect(await screen.findByText('At least 12 characters')).toBeInTheDocument()
    expect(screen.getByText('One uppercase letter')).toBeInTheDocument()
    expect(screen.getByText('One lowercase letter')).toBeInTheDocument()
    expect(screen.getByText('One number')).toBeInTheDocument()
    expect(screen.getByText('One symbol')).toBeInTheDocument()
    const submit = screen.getByRole('button', { name: /set password and sign in/i })
    expect(submit).toBeDisabled()
    fireEvent.change(screen.getByLabelText('New permanent password'), { target: { value: 'ValidPassword1!' } })
    fireEvent.change(screen.getByLabelText('Confirm permanent password'), { target: { value: 'different' } })
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument()
    expect(submit).toBeDisabled()
  })

  it('opens settings and saves configured board categories', async () => {
    window.history.replaceState({}, '', '/boards/all-company')
    sessionStorage.setItem('ama-board-session', JSON.stringify({ accessToken: 'access', idToken, email: 'admin@example.com', groups: ['Admins'] }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /board settings/i }))
    expect(screen.getByRole('heading', { name: /board settings/i })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/boards/all-company/settings')
    const categoryInput = await screen.findByLabelText(/question categories/i)
    fireEvent.change(categoryInput, { target: { value: 'Roadmap, Culture' } })
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }))
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([, options]) => {
      const request = JSON.parse(String(options?.body))
      return request.query.includes('mutation SaveBoard') && request.query.includes('categories') && request.variables.input.categories.join(',') === 'Roadmap,Culture'
    })).toBe(true))
    fireEvent.click(screen.getByRole('button', { name: 'Participation' }))
    expect(screen.getByRole('heading', { name: /access and participation/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Moderators' }))
    expect(screen.getByRole('heading', { name: /board moderators/i })).toBeInTheDocument()
  })

  it('shows the signed-in account and site administration', () => {
    sessionStorage.setItem('ama-board-session', JSON.stringify({ accessToken: 'access', idToken, email: 'admin@example.com', groups: ['Admins'] }))
    render(<App />)
    expect(screen.queryByRole('button', { name: /log in/i })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /admin@example.com/i }))
    fireEvent.click(screen.getByRole('button', { name: /admin panel/i }))
    expect(screen.getByRole('heading', { name: 'Administration' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /welcome, admin@example.com/i })).toBeInTheDocument()
  })

  it('creates an organisation user from the admin panel', async () => {
    window.history.replaceState({}, '', '/admin')
    sessionStorage.setItem('ama-board-session', JSON.stringify({ accessToken: 'access', idToken, email: 'admin@example.com', groups: ['Admins'] }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Users' }))
    fireEvent.click(screen.getByRole('button', { name: /create user/i }))
    expect(screen.getByRole('dialog', { name: /create organisation user/i })).toBeInTheDocument()
    const submit = screen.getByRole('button', { name: /create user and send invitation/i })
    expect(submit).toBeDisabled()
    fireEvent.change(screen.getByPlaceholderText('new.user@company.com'), { target: { value: 'new.user@company.com' } })
    fireEvent.click(submit)
    expect(await screen.findByText('new.user@company.com')).toBeInTheDocument()
    expect(screen.getByText(/temporary-password invitation/i)).toBeInTheDocument()
  })

  it('lists Cognito users and provides administrator and moderator role management', async () => {
    window.history.replaceState({}, '', '/admin')
    sessionStorage.setItem('ama-board-session', JSON.stringify({ accessToken: 'access', idToken, email: 'admin@example.com', groups: ['Admins'] }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Users' }))
    expect(await screen.findByText('member@example.com')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: /manage roles/i })[1])
    expect(screen.getByRole('dialog', { name: /manage roles/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /organisation administrator/i })).toBeInTheDocument()
    expect(screen.getByText(/board moderator access/i)).toBeInTheDocument()
  })

  it('creates a board from the admin panel', async () => {
    window.history.replaceState({}, '', '/admin')
    sessionStorage.setItem('ama-board-session', JSON.stringify({ accessToken: 'access', idToken, email: 'admin@example.com', groups: ['Admins'] }))
    window.__AMA_BOARD_CONFIG__ = { appSyncEndpoint: 'https://appsync.example/graphql' }
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (_url: string, options: RequestInit) => {
      const query = JSON.parse(String(options.body)).query
      const data = query.includes('ListBoards') ? { listBoards: [] }
        : query.includes('query Org') ? { getOrganizationSettings: { organizationName: 'Anyhow Only', defaultVisibility: 'UNLISTED', defaultVotingMode: 'UP_DOWN', membersCanCreateBoards: false } }
          : query.includes('CreateBoard') ? { createBoard: { id: 'new-board', title: 'Product AMA' } }
            : query.includes('query Board') ? { getBoard: { id: 'new-board', title: 'Product AMA', description: '', visibility: 'UNLISTED', postingPolicy: 'ANYONE', votingMode: 'UP_DOWN', commentsEnabled: true, visibleVoteTotals: true, anonymousPosting: true, categories: ['Strategy', 'Product', 'Culture', 'People'] } }
              : {}
      return { ok: true, json: async () => ({ data }) }
    }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /create board/i }))
    fireEvent.change(screen.getByPlaceholderText(/quarterly leadership/i), { target: { value: 'Product AMA' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Create board' })[1])
    await waitFor(() => expect(window.location.pathname).toBe('/boards/new-board/settings'))
  })

  it('deletes a board through an in-app confirmation dialog', async () => {
    window.history.replaceState({}, '', '/admin')
    sessionStorage.setItem('ama-board-session', JSON.stringify({ accessToken: 'access', idToken, email: 'admin@example.com', groups: ['Admins'] }))
    const confirmSpy = vi.spyOn(window, 'confirm')
    window.__AMA_BOARD_CONFIG__ = { appSyncEndpoint: 'https://appsync.example/graphql' }
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (_url: string, options: RequestInit) => {
      const query = JSON.parse(String(options.body)).query
      const data = query.includes('ListBoards') ? { listBoards: [{ id: 'board-to-delete', title: 'Old AMA', description: '', visibility: 'UNLISTED' }] }
        : query.includes('query Org') ? { getOrganizationSettings: { organizationName: 'Anyhow Only', defaultVisibility: 'UNLISTED', defaultVotingMode: 'UP_DOWN', membersCanCreateBoards: false } }
          : query.includes('DeleteBoard') ? { deleteBoard: { id: 'board-to-delete', title: 'Old AMA' } } : {}
      return { ok: true, json: async () => ({ data }) }
    }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Boards' }))
    fireEvent.click(await screen.findByRole('button', { name: /delete old ama/i }))
    expect(screen.getByRole('dialog', { name: /delete board permanently/i })).toBeInTheDocument()
    const deleteButton = screen.getByRole('button', { name: /^delete board$/i })
    expect(deleteButton).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/type old ama to confirm/i), { target: { value: 'Old AMA' } })
    fireEvent.click(deleteButton)
    await waitFor(() => expect(screen.queryByText('Old AMA')).not.toBeInTheDocument())
    expect(confirmSpy).not.toHaveBeenCalled()
  })

  it('opens the about page', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'About' }))
    expect(screen.getByRole('heading', { name: /honest questions/i })).toBeInTheDocument()
  })
})
