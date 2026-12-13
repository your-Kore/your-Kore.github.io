import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Bell, Heart, MessageCircle, MoreHorizontal, Plus, Search, Send, ShieldAlert, UserPlus, Users, X, ImagePlus, Trash2, Lock, SmilePlus, BellRing, Smartphone, Sticker, ArrowDown } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import type { ProfileRow } from '@/types/database'

type Area = 'home' | 'explore' | 'messages' | 'notifications' | 'profile' | 'settings'
type Post = { id: string; author_id: string; body: string; image_path: string | null; created_at: string; profiles: ProfileRow; likes?: { user_id: string }[]; comments?: Comment[] }
type Comment = { id: string; post_id: string; user_id: string; body: string; created_at: string; profiles: ProfileRow }
type Person = ProfileRow & { followed?: boolean }
type Notice = { id: string; kind: string; actor_id: string; post_id: string | null; message_id?: string | null; created_at: string; read_at: string | null; actor: ProfileRow }
type MessageReaction = { id: string; user_id: string; emoji: string }
type Conversation = { id: string; title: string | null; is_group: boolean; updated_at: string; members: { user_id: string; profiles: ProfileRow }[]; last_message?: { body: string } }
const db = () => supabase as any
const err = (e: unknown) => {
  if (e instanceof Error) return e.message
  if (typeof e === 'object' && e !== null && 'message' in e) return String((e as { message: unknown }).message)
  return 'Не удалось выполнить действие.'
}
const time = (value: string) => new Intl.DateTimeFormat('ru', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
const MESSAGE_REACTIONS = ['❤️', '😂', '👍', '🔥', '😮', '😢']
const MESSAGE_STICKERS = ['🥹', '😎', '😂', '😍', '🤗', '😭', '🎉', '💖', '🔥', '👏', '🫶', '✨', '🐱', '🐸', '🌸', '🍓']

type GifCatalogItem = {
  id: string
  title: string
  category: 'Привет' | 'Смешно' | 'Танцы' | 'Эмоции' | 'Настроение' | 'Животные' | 'Праздник'
  url: string
  attribution: string
  license: string
  sourceUrl: string
}

// Curated, freely reusable animated GIFs from Wikimedia Commons.
// Every item keeps a visible attribution and a link to its original file page.
const CHAT_GIF_CATALOG: GifCatalogItem[] = [
  { id: 'wave', title: 'Привет!', category: 'Привет', url: 'https://upload.wikimedia.org/wikipedia/commons/5/5d/Bye-Bye1.gif', attribution: 'عراقي1', license: 'CC BY-SA 3.0', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Bye-Bye1.gif' },
  { id: 'awesome', title: 'Ахаха', category: 'Смешно', url: 'https://upload.wikimedia.org/wikipedia/commons/1/13/Animated_Awesome_Face_smiley.gif', attribution: 'Oneillge2029', license: 'CC BY-SA 4.0', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Animated_Awesome_Face_smiley.gif' },
  { id: 'dance', title: 'Танцую!', category: 'Танцы', url: 'https://upload.wikimedia.org/wikipedia/commons/b/bf/Smiley-Dance.gif', attribution: 'Krabat der Zauberlehrling', license: 'CC BY 3.0', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Smiley-Dance.gif' },
  { id: 'sad', title: 'Грущу', category: 'Эмоции', url: 'https://upload.wikimedia.org/wikipedia/commons/2/2c/Sad_Smiley.gif', attribution: 'Ariking777', license: 'CC BY-SA 3.0', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Sad_Smiley.gif' },
  { id: 'flex', title: 'Я могу!', category: 'Настроение', url: 'https://upload.wikimedia.org/wikipedia/commons/0/08/Smiley-Muskel.gif', attribution: 'Krabat der Zauberlehrling', license: 'CC BY 3.0', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Smiley-Muskel.gif' },
  { id: 'sleep', title: 'Спокойной ночи', category: 'Настроение', url: 'https://upload.wikimedia.org/wikipedia/commons/8/83/Zzz.gif', attribution: 'Feedback', license: 'Public Domain', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Zzz.gif' },
  { id: 'smile', title: 'Улыбка', category: 'Эмоции', url: 'https://upload.wikimedia.org/wikipedia/commons/7/79/Smile_animation.gif', attribution: 'Trần Nguyễn Minh Huy', license: 'CC BY-SA 3.0', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Smile_animation.gif' },
  { id: 'cat-faces', title: 'Мордашки кота', category: 'Животные', url: 'https://upload.wikimedia.org/wikipedia/commons/8/81/Cat_funny_gif.gif', attribution: 'Amrutha Unni', license: 'CC BY-SA 4.0', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Cat_funny_gif.gif' },
  { id: 'cat-run', title: 'Бегущий кот', category: 'Животные', url: 'https://upload.wikimedia.org/wikipedia/commons/7/74/Cartoon_Cat_Running.gif', attribution: 'Corwin', license: 'CC BY 2.5', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Cartoon_Cat_Running.gif' },
  { id: 'kitty', title: 'Милый котик', category: 'Животные', url: 'https://upload.wikimedia.org/wikipedia/commons/7/71/Animatedkitty.gif', attribution: 'Miranda', license: 'CC BY-SA 2.5', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Animatedkitty.gif' },
  { id: 'confetti', title: 'Поздравляю!', category: 'Праздник', url: 'https://upload.wikimedia.org/wikipedia/commons/f/fd/Wikipedia20_animated_Confetti.gif', attribution: 'Wikimedia Deutschland; Kunal Sen & Tisha Pillai', license: 'CC BY-SA 4.0', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Wikipedia20_animated_Confetti.gif' },
  { id: 'wave-hand', title: 'Машу рукой', category: 'Привет', url: 'https://upload.wikimedia.org/wikipedia/commons/6/60/WMDE_Hand_Wave.gif', attribution: 'Wikimedia Deutschland UX Team', license: 'CC BY-SA 4.0', sourceUrl: 'https://commons.wikimedia.org/wiki/File:WMDE_Hand_Wave.gif' },
]
const CHAT_GIF_CATEGORIES = ['Все', 'Привет', 'Смешно', 'Танцы', 'Эмоции', 'Животные', 'Праздник', 'Настроение'] as const

type GiphyGif = {
  id: string
  title: string
  url: string
  previewUrl: string
  userName: string
  sourceUrl: string
  analytics?: {
    onload?: { url?: string }
    onclick?: { url?: string }
    onsent?: { url?: string }
  }
}

type GiphyApiItem = {
  id?: string
  title?: string
  url?: string
  images?: {
    fixed_height_small?: { url?: string }
    downsized_small?: { url?: string }
    fixed_height?: { url?: string }
    downsized_medium?: { url?: string }
    downsized?: { url?: string }
    original?: { url?: string }
  }
  user?: { display_name?: string; username?: string }
  analytics?: GiphyGif['analytics']
}

// Search categories are sent as exact search terms to GIPHY.
const GIPHY_QUICK_CATEGORIES = [
  { label: 'Популярное', query: '' },
  { label: 'Мемы', query: 'memes' },
  { label: 'Реакции', query: 'reaction' },
  { label: 'Коты', query: 'cats' },
  { label: 'Привет', query: 'hello' },
  { label: 'Танцы', query: 'dance' },
  { label: 'Игры', query: 'gaming' },
  { label: 'Праздник', query: 'celebration' },
] as const

function Avatar({ profile, size = 38 }: { profile?: ProfileRow | null; size?: number }) {
  const [url, setUrl] = useState('')
  useEffect(() => { let live = true; if (!profile?.avatar_path || !supabase) { setUrl(''); return () => { live = false } }; supabase.storage.from('avatars').createSignedUrl(profile.avatar_path, 1800).then(({ data }) => { if (live) setUrl(data?.signedUrl ?? '') }); return () => { live = false } }, [profile?.avatar_path])
  return <span className="k-avatar" style={{ width: size, height: size }}>{url ? <img src={url} alt="" /> : (profile?.display_name || 'K').slice(0, 1).toUpperCase()}</span>
}

export function SocialWorkspace({ user, profile, area, onAreaChange, onEdit }: { user: { id: string }; profile: ProfileRow; area: Area; onAreaChange: (area: Area) => void; onEdit: () => void }) {
  const [posts, setPosts] = useState<Post[]>([])
  const [people, setPeople] = useState<Person[]>([])
  const [peopleLoading, setPeopleLoading] = useState(false)
  const [notices, setNotices] = useState<Notice[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConversation, setActiveConversation] = useState<string>('')
  const [messages, setMessages] = useState<any[]>([])
  const [messageText, setMessageText] = useState('')
  const [messageImage, setMessageImage] = useState<File | null>(null)
  const [messageUploading, setMessageUploading] = useState(false)
  const [showStickerPicker, setShowStickerPicker] = useState(false)
  const [showGifPicker, setShowGifPicker] = useState(false)
  const [gifUrl, setGifUrl] = useState('')
  const [gifSearch, setGifSearch] = useState('')
  const [gifCategory, setGifCategory] = useState<(typeof CHAT_GIF_CATEGORIES)[number]>('Все')
  const [gifProvider, setGifProvider] = useState<'giphy' | 'library'>('giphy')
  const [giphyCategory, setGiphyCategory] = useState<string>('Популярное')
  const [giphyItems, setGiphyItems] = useState<GiphyGif[]>([])
  const [giphyLoading, setGiphyLoading] = useState(false)
  const [giphyError, setGiphyError] = useState('')
  const [giphyOffset, setGiphyOffset] = useState(0)
  const [giphyHasMore, setGiphyHasMore] = useState(false)
  const [recentGifSearches, setRecentGifSearches] = useState<string[]>(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem('kore-giphy-recent-searches') || '[]')
      return Array.isArray(stored) ? stored.filter((item): item is string => typeof item === 'string').slice(0, 6) : []
    } catch { return [] }
  })
  const giphyCustomerIdRef = useRef<Promise<string> | null>(null)
  const giphyOnloadTrackedRef = useRef<Set<string>>(new Set())
  const messageScrollerRef = useRef<HTMLDivElement | null>(null)
  const keepLatestMessageInView = useRef(true)
  const [showJumpToLatest, setShowJumpToLatest] = useState(false)
  const [reactionFor, setReactionFor] = useState<string>('')
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')
  const [postImage, setPostImage] = useState<File | null>(null)
  const [commentDraft, setCommentDraft] = useState<Record<string, string>>({})
  const [commentOpen, setCommentOpen] = useState<string>('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [myRole, setMyRole] = useState('member')
  const [showCompose, setShowCompose] = useState(false)
  const [showGroupCreate, setShowGroupCreate] = useState(false)
  const [groupTitle, setGroupTitle] = useState('')
  const [groupSearch, setGroupSearch] = useState('')
  const [selectedGroupMembers, setSelectedGroupMembers] = useState<Person[]>([])
  const [newChatUser, setNewChatUser] = useState('')
  const [postQuery, setPostQuery] = useState('')

  const loadPosts = useCallback(async () => {
    const { data, error: e } = await db().from('posts').select('*, profiles!posts_author_id_fkey(*), likes(user_id), comments(id,post_id,user_id,body,created_at,profiles(*))').is('deleted_at', null).order('created_at', { ascending: false }).limit(50)
    if (e) throw e
    setPosts((data || []).filter((p: any) => p.profiles && (p.profiles.visibility === 'public' || p.author_id === user.id)))
  }, [user.id])
  const loadPeople = useCallback(async (term = '') => {
    const cleanTerm = term.trim().replace(/^@/, '').replace(/[%,()]/g, '').slice(0, 40)
    const baseQuery = () => db().from('profiles').select('*')
      .eq('visibility', 'public')
      .neq('id', user.id)
      .order('created_at', { ascending: false })
      .limit(40)

    let data: Person[] = []
    if (cleanTerm) {
      // Query username and display name separately. This avoids fragile raw
      // PostgREST .or() expressions and makes searches with @username work.
      const [byUsername, byDisplayName] = await Promise.all([
        baseQuery().ilike('username', `%${cleanTerm}%`),
        baseQuery().ilike('display_name', `%${cleanTerm}%`),
      ])
      if (byUsername.error) throw byUsername.error
      if (byDisplayName.error) throw byDisplayName.error
      const unique = new Map<string, Person>()
      for (const person of [...(byUsername.data || []), ...(byDisplayName.data || [])] as Person[]) {
        unique.set(person.id, person)
      }
      data = [...unique.values()]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 40)
    } else {
      const result = await baseQuery()
      if (result.error) throw result.error
      data = (result.data || []) as Person[]
    }

    const ids = data.map((person) => person.id)
    const follows = ids.length
      ? await db().from('follows').select('following_id,status').eq('follower_id', user.id).in('following_id', ids)
      : { data: [], error: null }
    if (follows.error) throw follows.error
    const followed = new Map<string, boolean>((follows.data || []).map((f: any): [string, boolean] => [String(f.following_id), f.status === 'accepted']))
    setPeople(data.map((person) => ({ ...person, followed: followed.get(person.id) === true })))
  }, [user.id])
  const loadNotices = useCallback(async () => {
    const { data, error: e } = await db().from('notifications').select('*, actor:profiles!notifications_actor_id_fkey(*)').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50)
    if (e) throw e
    setNotices(data || [])
  }, [user.id])
  const loadConversations = useCallback(async () => {
    const { data, error: e } = await db().from('conversation_members').select('conversation:conversations(*, members:conversation_members(user_id, profiles(*)))').eq('user_id', user.id)
    if (e) throw e
    const rows = (data || []).map((x: any) => x.conversation).filter(Boolean)
    setConversations(rows)
    if (!activeConversation && rows[0]) setActiveConversation(rows[0].id)
  }, [user.id, activeConversation])
  const loadMessages = useCallback(async (id: string) => {
    if (!id) { setMessages([]); return }
    const { data, error: e } = await db().from('messages').select('*, profiles(*), reactions:message_reactions(id,user_id,emoji)').eq('conversation_id', id).order('created_at', { ascending: true }).limit(100)
    if (e) throw e
    setMessages(data || [])
    await db().from('messages').update({ read_at: new Date().toISOString() }).eq('conversation_id', id).neq('sender_id', user.id).is('read_at', null)
  }, [user.id])
  useEffect(() => { let live = true; (async () => { try { const { data } = await db().from('user_roles').select('role').eq('user_id', user.id).maybeSingle(); if (live) setMyRole(data?.role || 'member'); await loadPosts(); await loadPeople(); await loadNotices(); await loadConversations() } catch (e) { if (live) setError(err(e)) } })(); return () => { live = false } }, [user.id, loadPosts, loadPeople, loadNotices, loadConversations])
  useEffect(() => { if (area === 'messages' && activeConversation) void loadMessages(activeConversation).catch(e => setError(err(e))) }, [area, activeConversation, loadMessages])
  useEffect(() => {
    keepLatestMessageInView.current = true
    setShowJumpToLatest(false)
    const frame = window.requestAnimationFrame(() => {
      const node = messageScrollerRef.current
      if (node) node.scrollTop = node.scrollHeight
    })
    return () => window.cancelAnimationFrame(frame)
  }, [activeConversation])
  useEffect(() => {
    const node = messageScrollerRef.current
    if (!node) return
    if (keepLatestMessageInView.current) {
      window.requestAnimationFrame(() => node.scrollTo({ top: node.scrollHeight, behavior: 'smooth' }))
    } else {
      setShowJumpToLatest(true)
    }
  }, [messages])
  useEffect(() => { if (!supabase) return; const channel = supabase.channel(`kore-live-${user.id}`).on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, () => { void loadPosts().catch(() => {}) }).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, () => { void loadNotices().catch(() => {}) }).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => { if (payload.new && (payload.new as any).conversation_id === activeConversation) void loadMessages(activeConversation).catch(() => {}) }).on('postgres_changes', { event: '*', schema: 'public', table: 'message_reactions' }, () => { if (activeConversation) void loadMessages(activeConversation).catch(() => {}) }).subscribe(); return () => { void supabase?.removeChannel(channel) } }, [user.id, activeConversation, loadPosts, loadNotices, loadMessages])

  async function searchPeople() {
    setPeopleLoading(true)
    setError('')
    try {
      await loadPeople(search)
    } catch (e) {
      setError(err(e))
    } finally {
      setPeopleLoading(false)
    }
  }

  async function createPost(e: FormEvent) { e.preventDefault(); if (!draft.trim()) return; setBusy(true); setError(''); try { let image_path: string | null = null; if (postImage) { if (!['image/jpeg','image/png','image/webp'].includes(postImage.type) || postImage.size > 5 * 1024 * 1024) throw new Error('Изображение должно быть JPG, PNG или WebP и не больше 5 МБ.'); const ext = postImage.type.split('/')[1]; image_path = `${user.id}/${crypto.randomUUID()}.${ext}`; const { error: uploadError } = await supabase!.storage.from('post-media').upload(image_path, postImage, { contentType: postImage.type, upsert: false }); if (uploadError) throw uploadError; } const { error: e2 } = await db().from('posts').insert({ author_id: user.id, body: draft.trim(), image_path }); if (e2) throw e2; setDraft(''); setPostImage(null); setShowCompose(false); await loadPosts() } catch (e) { setError(err(e)) } finally { setBusy(false) } }
  async function toggleLike(post: Post) { const liked = post.likes?.some(x => x.user_id === user.id); const { error: e } = liked ? await db().from('likes').delete().eq('post_id', post.id).eq('user_id', user.id) : await db().from('likes').insert({ post_id: post.id, user_id: user.id }); if (e) setError(err(e)); else await loadPosts() }
  async function addComment(postId: string) { const body = commentDraft[postId]?.trim(); if (!body) return; const { error: e } = await db().from('comments').insert({ post_id: postId, user_id: user.id, body }); if (e) setError(err(e)); else { setCommentDraft(v => ({ ...v, [postId]: '' })); await loadPosts() } }
  async function follow(person: Person) { const existing = await db().from('follows').select('id').eq('follower_id', user.id).eq('following_id', person.id).maybeSingle(); const result = existing.data ? await db().from('follows').delete().eq('id', existing.data.id) : await db().from('follows').insert({ follower_id: user.id, following_id: person.id, status: 'accepted' }); if (result.error) setError(err(result.error)); else await loadPeople(search) }
  async function report(targetType: string, targetId: string) { const reason = window.prompt('Почему ты отправляешь жалобу?'); if (!reason?.trim()) return; const { error: e } = await db().from('reports').insert({ reporter_id: user.id, target_type: targetType, target_id: targetId, reason: reason.trim() }); setError(e ? err(e) : 'Жалоба отправлена модераторам.') }
  async function block(personId: string) { const { error: e } = await db().from('blocks').insert({ blocker_id: user.id, blocked_id: personId }); if (e) setError(err(e)); else { setPeople(v => v.filter(p => p.id !== personId)); setPosts(v => v.filter(p => p.author_id !== personId)) } }
  async function startDirectChat(person: Person) {
    setBusy(true)
    setError('')
    try {
      const { data, error: e } = await db().rpc('kore_create_direct_conversation', { other_user_id: person.id })
      if (e) throw e
      await loadConversations()
      setActiveConversation(data)
      onAreaChange('messages')
    } catch (e) {
      setError(err(e))
    } finally {
      setBusy(false)
    }
  }
  async function startChat() {
    const username = newChatUser.replace(/^@/, '').trim().toLowerCase()
    let person = people.find(p => p.username.toLowerCase() === username)
    if (!person && username) {
      try {
        const { data, error: lookupError } = await db().from('profiles').select('*').eq('username', username).eq('visibility', 'public').maybeSingle()
        if (lookupError) throw lookupError
        person = (data as Person | null) ?? undefined
      } catch (e) { setError(err(e)); return }
    }
    if (!person) return setError('Пользователь не найден. Сначала найди его во вкладке «Обзор».')
    await startDirectChat(person)
    setNewChatUser('')
  }
  async function createGroupChat(e: FormEvent) {
    e.preventDefault()
    if (groupTitle.trim().length < 2) return setError('Название группы должно содержать не менее двух символов.')
    if (selectedGroupMembers.length < 2) return setError('Для группы выбери минимум двух других участников.')
    if (selectedGroupMembers.length > 20) return setError('В одну группу можно добавить не более 20 участников помимо тебя.')
    setBusy(true)
    setError('')
    try {
      const { data, error: e } = await db().rpc('kore_create_group_conversation', {
        group_title: groupTitle.trim(),
        member_user_ids: selectedGroupMembers.map(member => member.id),
      })
      if (e) throw e
      await loadConversations()
      setActiveConversation(data)
      setShowGroupCreate(false)
      setGroupTitle('')
      setGroupSearch('')
      setSelectedGroupMembers([])
      onAreaChange('messages')
    } catch (e) {
      setError(err(e))
    } finally {
      setBusy(false)
    }
  }
  async function sendMessage(e: FormEvent) {
    e.preventDefault()
    const body = messageText.trim()
    if ((!body && !messageImage) || !activeConversation || messageUploading) return
    setMessageUploading(true)
    setError('')
    let mediaPath: string | null = null
    try {
      let messageType: 'text' | 'image' | 'gif' = 'text'
      if (messageImage) {
        const accepted = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
        if (!accepted.includes(messageImage.type)) throw new Error('Можно отправлять JPG, PNG, WebP или GIF.')
        if (messageImage.size > 15 * 1024 * 1024) throw new Error('Размер изображения или GIF не должен превышать 15 МБ.')
        messageType = messageImage.type === 'image/gif' ? 'gif' : 'image'
        const extension = messageImage.type === 'image/jpeg' ? 'jpg' : messageImage.type.split('/')[1]
        mediaPath = `${activeConversation}/${user.id}/${crypto.randomUUID()}.${extension}`
        const { error: uploadError } = await supabase!.storage.from('chat-media').upload(mediaPath, messageImage, {
          contentType: messageImage.type,
          upsert: false,
        })
        if (uploadError) throw uploadError
      }

      const { error: insertError } = await db().from('messages').insert({
        conversation_id: activeConversation,
        sender_id: user.id,
        body,
        message_type: messageType,
        media_path: mediaPath,
      })
      if (insertError) {
        if (mediaPath) await supabase!.storage.from('chat-media').remove([mediaPath])
        throw insertError
      }
      setMessageText('')
      setMessageImage(null)
      setShowStickerPicker(false)
      setShowGifPicker(false)
      keepLatestMessageInView.current = true
      await loadMessages(activeConversation)
    } catch (sendError) {
      setError(err(sendError))
    } finally {
      setMessageUploading(false)
    }
  }

  async function sendSticker(sticker: string) {
    if (!activeConversation || messageUploading) return
    setError('')
    const { error: insertError } = await db().from('messages').insert({
      conversation_id: activeConversation,
      sender_id: user.id,
      body: '',
      message_type: 'sticker',
      sticker_code: sticker,
    })
    if (insertError) setError(err(insertError))
    else {
      setShowStickerPicker(false)
      keepLatestMessageInView.current = true
      await loadMessages(activeConversation)
    }
  }

  async function sendCatalogGif(gif: GifCatalogItem) {
    if (!activeConversation || messageUploading) return
    setMessageUploading(true)
    setError('')
    try {
      const { error: insertError } = await db().from('messages').insert({
        conversation_id: activeConversation,
        sender_id: user.id,
        body: messageText.trim(),
        message_type: 'gif',
        media_url: gif.url,
      })
      if (insertError) throw insertError
      setMessageText('')
      setShowGifPicker(false)
      setGifSearch('')
      keepLatestMessageInView.current = true
      await loadMessages(activeConversation)
    } catch (gifError) {
      setError(err(gifError))
    } finally {
      setMessageUploading(false)
    }
  }

  async function getGiphyCustomerId() {
    if (!giphyCustomerIdRef.current) {
      giphyCustomerIdRef.current = (async () => {
        try {
          const existing = window.localStorage.getItem('kore-giphy-customer-id')
          if (existing) return existing
        } catch { /* Continue with a new anonymous ID. */ }

        const apiKey = import.meta.env.VITE_GIPHY_API_KEY?.trim()
        if (apiKey) {
          try {
            const randomIdUrl = new URL('https://api.giphy.com/v1/randomid')
            randomIdUrl.searchParams.set('api_key', apiKey)
            const response = await fetch(randomIdUrl.toString(), { cache: 'no-store' })
            const payload = await response.json().catch(() => ({}))
            const randomId = payload?.data?.id || payload?.data?.random_id
            if (response.ok && typeof randomId === 'string' && randomId) {
              try { window.localStorage.setItem('kore-giphy-customer-id', randomId) } catch { /* Storage is optional. */ }
              return randomId
            }
          } catch { /* Fall back to an anonymous local ID. */ }
        }

        const generated = window.crypto?.randomUUID?.() || `kore-${Date.now()}-${Math.random().toString(36).slice(2)}`
        try { window.localStorage.setItem('kore-giphy-customer-id', generated) } catch { /* Storage is optional. */ }
        return generated
      })()
    }
    return giphyCustomerIdRef.current
  }

  async function pingGiphyAnalytics(analyticsUrl?: string) {
    if (!analyticsUrl) return
    try {
      const target = new URL(analyticsUrl)
      target.searchParams.set('customer_id', await getGiphyCustomerId())
      target.searchParams.set('ts', String(Date.now()))
      void fetch(target.toString(), { method: 'GET', mode: 'no-cors', cache: 'no-store', keepalive: true }).catch(() => undefined)
    } catch { /* Analytics must never interrupt sending a message. */ }
  }

  function rememberRecentGifSearch(value: string) {
    const term = value.trim().slice(0, 50)
    if (!term) return
    setRecentGifSearches(current => {
      const next = [term, ...current.filter(item => item.toLocaleLowerCase('ru') !== term.toLocaleLowerCase('ru'))].slice(0, 6)
      try { window.localStorage.setItem('kore-giphy-recent-searches', JSON.stringify(next)) } catch { /* Search history is optional. */ }
      return next
    })
  }

  async function sendGiphyGif(gif: GiphyGif) {
    if (!activeConversation || messageUploading) return
    setMessageUploading(true)
    setError('')
    try {
      const { error: insertError } = await db().from('messages').insert({
        conversation_id: activeConversation,
        sender_id: user.id,
        body: messageText.trim(),
        message_type: 'gif',
        media_url: gif.url,
      })
      if (insertError) throw insertError
      pingGiphyAnalytics(gif.analytics?.onsent?.url)
      setMessageText('')
      setShowGifPicker(false)
      setGifSearch('')
      setGiphyItems([])
      keepLatestMessageInView.current = true
      await loadMessages(activeConversation)
    } catch (gifError) {
      setError(err(gifError))
    } finally {
      setMessageUploading(false)
    }
  }

  async function sendGif(e: FormEvent) {
    e.preventDefault()
    if (!activeConversation || messageUploading) return
    try {
      const parsed = new URL(gifUrl.trim())
      const host = parsed.hostname.toLowerCase()
      const allowedHost = /^media\d*\.giphy\.com$/.test(host) || host === 'i.giphy.com' || host === 'commons.wikimedia.org' || host === 'upload.wikimedia.org'
      if (parsed.protocol !== 'https:' || !allowedHost || !/\.gif$/i.test(parsed.pathname)) {
        throw new Error('Нужна HTTPS-ссылка на GIF из GIPHY или Wikimedia Commons.')
      }
      const { error: insertError } = await db().from('messages').insert({
        conversation_id: activeConversation,
        sender_id: user.id,
        body: messageText.trim(),
        message_type: 'gif',
        media_url: parsed.toString(),
      })
      if (insertError) throw insertError
      setMessageText('')
      setGifUrl('')
      setShowGifPicker(false)
      keepLatestMessageInView.current = true
      await loadMessages(activeConversation)
    } catch (gifError) {
      setError(err(gifError))
    }
  }
  async function toggleMessageReaction(messageId: string, emoji: string) {
    const message = messages.find(item => item.id === messageId)
    const existing = (message?.reactions || []).find((reaction: MessageReaction) => reaction.user_id === user.id) as MessageReaction | undefined
    let result: any
    if (existing?.emoji === emoji) {
      result = await db().from('message_reactions').delete().eq('message_id', messageId).eq('user_id', user.id)
    } else if (existing) {
      result = await db().from('message_reactions').update({ emoji }).eq('message_id', messageId).eq('user_id', user.id)
    } else {
      result = await db().from('message_reactions').insert({ message_id: messageId, user_id: user.id, emoji })
    }
    if (result.error) setError(err(result.error))
    else { setReactionFor(''); if (activeConversation) await loadMessages(activeConversation) }
  }
  async function markAllRead() { const { error: e } = await db().from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', user.id).is('read_at', null); if (e) setError(err(e)); else await loadNotices() }
  async function deletePost(post: Post) {
    if (!window.confirm('Удалить публикацию?')) return
    setBusy(true)
    setError('')
    try {
      const { error: deleteError } = await db().rpc('kore_delete_own_post', { target_post_id: post.id })
      if (deleteError) {
        if (/kore_delete_own_post|schema cache|could not find the function/i.test(deleteError.message || '')) {
          throw new Error('Функция удаления ещё не установлена. Выполни в папке проекта: npx.cmd supabase db push --remote')
        }
        throw deleteError
      }
      setPosts(current => current.filter(item => item.id !== post.id))
      if (post.image_path) {
        const { error: storageError } = await supabase!.storage.from('post-media').remove([post.image_path])
        if (storageError) console.warn('Kore post image cleanup:', storageError.message)
      }
    } catch (deleteError) {
      setError(`Не удалось удалить публикацию: ${err(deleteError)}`)
    } finally {
      setBusy(false)
    }
  }

  const unread = notices.filter(n => !n.read_at).length
  const title = ({ home: 'Лента', explore: 'Открывай новое', messages: 'Сообщения', notifications: 'Уведомления', profile: 'Мой профиль', settings: 'Настройки' } as Record<Area, string>)[area]
  const visiblePosts = useMemo(() => area === 'profile' ? posts.filter(p => p.author_id === user.id) : posts, [area, posts, user.id])
  const visibleChatGifs = useMemo(() => {
    const query = gifSearch.trim().toLocaleLowerCase('ru')
    return CHAT_GIF_CATALOG.filter(gif => (gifCategory === 'Все' || gif.category === gifCategory) && (!query || `${gif.title} ${gif.category} ${gif.attribution}`.toLocaleLowerCase('ru').includes(query)))
  }, [gifSearch, gifCategory])

  useEffect(() => {
    if (showGifPicker) return
    setGiphyItems([])
    setGiphyError('')
    setGiphyOffset(0)
  }, [showGifPicker])

  useEffect(() => {
    if (!showGifPicker || gifProvider !== 'giphy') return
    const apiKey = import.meta.env.VITE_GIPHY_API_KEY?.trim()
    if (!apiKey) {
      setGiphyItems([])
      setGiphyHasMore(false)
      setGiphyLoading(false)
      setGiphyError('Не настроен VITE_GIPHY_API_KEY. Добавь API-ключ GIPHY в GitHub Actions → Variables и пересобери сайт.')
      return
    }

    const controller = new AbortController()
    const presetQuery = GIPHY_QUICK_CATEGORIES.find(category => category.label === giphyCategory)?.query || ''
    const query = gifSearch.trim() || presetQuery
    const timer = window.setTimeout(async () => {
      setGiphyLoading(true)
      setGiphyError('')
      try {
        const endpoint = query ? 'search' : 'trending'
        const requestUrl = new URL(`https://api.giphy.com/v1/gifs/${endpoint}`)
        requestUrl.searchParams.set('api_key', apiKey)
        requestUrl.searchParams.set('limit', '24')
        requestUrl.searchParams.set('offset', String(giphyOffset))
        requestUrl.searchParams.set('rating', 'g')
        requestUrl.searchParams.set('bundle', 'messaging_non_clips')
        if (query) {
          requestUrl.searchParams.set('q', query)
          requestUrl.searchParams.set('lang', 'ru')
        }
        const response = await fetch(requestUrl.toString(), { signal: controller.signal, cache: 'no-store' })
        const payload = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(payload?.meta?.msg || `GIPHY API вернул ошибку ${response.status}.`)
        const entries: GiphyApiItem[] = Array.isArray(payload?.data) ? payload.data : []
        const results: GiphyGif[] = entries.flatMap((entry, index) => {
          const fullUrl = entry.images?.downsized_medium?.url || entry.images?.downsized?.url || entry.images?.original?.url || entry.images?.fixed_height?.url
          const previewUrl = entry.images?.fixed_height_small?.url || entry.images?.downsized_small?.url || entry.images?.fixed_height?.url || fullUrl
          if (!entry.id || !fullUrl || !previewUrl) return []
          return [{
            id: entry.id,
            title: entry.title?.trim() || `GIF ${giphyOffset + index + 1}`,
            url: fullUrl,
            previewUrl,
            userName: entry.user?.display_name || entry.user?.username || 'GIPHY creator',
            sourceUrl: entry.url || 'https://giphy.com',
            analytics: entry.analytics,
          }]
        })
        setGiphyItems(current => giphyOffset === 0 ? results : [...current, ...results])
        const total = Number(payload?.pagination?.total_count || 0)
        setGiphyHasMore(giphyOffset + results.length < total && results.length > 0)
      } catch (apiError) {
        if (apiError instanceof Error && apiError.name === 'AbortError') return
        setGiphyError(err(apiError))
        if (giphyOffset === 0) setGiphyItems([])
        setGiphyHasMore(false)
      } finally {
        setGiphyLoading(false)
      }
    }, gifSearch.trim() ? 500 : 0)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [showGifPicker, gifProvider, gifSearch, giphyCategory, giphyOffset])

  useEffect(() => {
    if (!showGifPicker) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowGifPicker(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [showGifPicker])

  const selectedConversation = conversations.find(conversation => conversation.id === activeConversation)
  const selectedChatProfile = selectedConversation?.members?.find(member => member.user_id !== user.id)?.profiles
  const selectedChatTitle = selectedConversation?.is_group ? (selectedConversation.title || 'Групповой чат') : (selectedChatProfile?.display_name || 'Личный чат')
  const selectedChatSubtitle = selectedConversation?.is_group ? `${selectedConversation.members?.length || 0} участников` : (selectedChatProfile?.username ? `@${selectedChatProfile.username}` : 'Личная переписка')

  function handleMessageScroll() {
    const node = messageScrollerRef.current
    if (!node) return
    const atLatest = node.scrollHeight - node.scrollTop - node.clientHeight < 110
    keepLatestMessageInView.current = atLatest
    setShowJumpToLatest(!atLatest)
  }
  function jumpToLatestMessage() {
    const node = messageScrollerRef.current
    if (!node) return
    keepLatestMessageInView.current = true
    setShowJumpToLatest(false)
    node.scrollTo({ top: node.scrollHeight, behavior: 'smooth' })
  }

  return <div className="social-workspace">
    <header className="social-heading"><div><div className="eyebrow">KORE COMMUNITY</div><h1>{title}<span>.</span></h1></div><div className="social-heading-actions"><button className="social-icon" onClick={() => onAreaChange('notifications')} aria-label="Уведомления"><Bell size={18}/>{unread > 0 && <i/>}</button><button className="social-create" onClick={() => setShowCompose(true)}><Plus size={17}/> Создать</button></div></header>
    {error && <div className="social-alert"><span>{error}</span><button onClick={() => setError('')}><X size={15}/></button></div>}
    {area === 'home' || area === 'profile' ? <div className="social-feed">{area === 'home' && <section className="home-welcome"><div className="home-welcome-copy"><span>РАДЫ ТЕБЯ ВИДЕТЬ, {profile.display_name.toUpperCase()}</span><h2>Твоя лента.<br/><em>Твои люди.</em></h2><p>Делись тем, что важно, открывай новые знакомства и оставайся на связи.</p><button className="home-welcome-action" onClick={() => setShowCompose(true)}><Plus size={16}/> Создать публикацию</button></div><div className="home-welcome-mark" aria-hidden="true"><span>K</span><i/><b/></div></section>}{area === 'profile' && <div className="social-own-profile"><Avatar profile={profile} size={64}/><div><h2>{profile.display_name}</h2><span>@{profile.username}</span><p>{profile.bio || 'Пока ничего не рассказал о себе.'}</p><small>{profile.visibility === 'public' ? 'Публичный профиль' : 'Приватный профиль'}</small></div><button className="social-secondary" onClick={onEdit}>Изменить профиль</button></div>}{area === 'home' && <form className="social-composer" onSubmit={createPost}><Avatar profile={profile}/><textarea value={draft} onChange={e => setDraft(e.target.value)} placeholder="О чём думаешь?" maxLength={3000}/><button className="social-send" disabled={!draft.trim() || busy}><Send size={16}/></button></form>}{visiblePosts.length === 0 && <div className="social-empty"><SparklesFallback/><h3>{area === 'profile' ? 'Пока нет публикаций' : 'Лента пока пуста'}</h3><p>{area === 'profile' ? 'Твои публикации появятся здесь.' : 'Подпишись на интересных людей или создай первую публикацию.'}</p><button className="social-secondary" onClick={() => area === 'profile' ? setShowCompose(true) : onAreaChange('explore')}>{area === 'profile' ? 'Создать публикацию' : 'Найти людей'}</button></div>}{visiblePosts.map(post => <article className="social-post" key={post.id}><div className="social-post-head"><Avatar profile={post.profiles}/><div className="social-author"><strong>{post.profiles.display_name}</strong><span>@{post.profiles.username} · {time(post.created_at)}</span></div><button className="social-more" title="Пожаловаться" onClick={() => void report('post', post.id)}><MoreHorizontal size={19}/></button>{post.author_id === user.id && <button className="social-more" title="Удалить" onClick={() => void deletePost(post)}><Trash2 size={16}/></button>}</div>{post.body && <p className="social-post-body">{post.body}</p>}{post.image_path && <SocialPostImage path={post.image_path}/>}<div className="social-post-actions"><button className={post.likes?.some(x => x.user_id === user.id) ? 'liked' : ''} onClick={() => void toggleLike(post)}><Heart size={17}/>{post.likes?.length || 0}</button><button onClick={() => setCommentOpen(commentOpen === post.id ? '' : post.id)}><MessageCircle size={17}/>{post.comments?.length || 0}</button><button onClick={() => void report('post', post.id)}><ShieldAlert size={16}/>Пожаловаться</button></div>{commentOpen === post.id && <div className="social-comments">{post.comments?.map(c => <div className="social-comment" key={c.id}><Avatar profile={c.profiles} size={28}/><div><strong>{c.profiles.display_name}</strong><p>{c.body}</p></div></div>)}<form onSubmit={e => { e.preventDefault(); void addComment(post.id) }}><input value={commentDraft[post.id] || ''} onChange={e => setCommentDraft(v => ({ ...v, [post.id]: e.target.value }))} placeholder="Написать комментарий…" maxLength={1000}/><button disabled={!commentDraft[post.id]?.trim()}><Send size={15}/></button></form></div>}</article>)}</div> : null}
    {area === 'explore' && <section className="social-section"><div className="explore-toolbar"><div><h2>Люди Kore</h2><p>Находи знакомых, начинай личные переписки и собирай друзей в группы.</p></div><button className="social-create" onClick={() => setShowGroupCreate(true)} disabled={busy}><Users size={16}/> Создать группу</button></div><div className="social-search"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void searchPeople() } }} placeholder="Найти людей по имени или @username"/><button onClick={() => void searchPeople()} disabled={peopleLoading}>{peopleLoading ? 'Ищем…' : 'Найти'}</button></div><div className="social-search"><Search size={17}/><input value={postQuery} onChange={e => setPostQuery(e.target.value)} placeholder="Найти публикации по тексту"/></div>{postQuery.trim() && <div className="social-search-results">{posts.filter(p => p.body.toLowerCase().includes(postQuery.toLowerCase())).map(p => <article key={p.id}><strong>{p.profiles.display_name} · @{p.profiles.username}</strong><p>{p.body}</p><small>{time(p.created_at)}</small></article>)}{posts.filter(p => p.body.toLowerCase().includes(postQuery.toLowerCase())).length === 0 && <p>Публикаций с таким текстом пока нет.</p>}</div>}<div className="social-people">{people.map(p => <article className="social-person" key={p.id}><Avatar profile={p} size={44}/><div className="social-person-info"><strong>{p.display_name}</strong><span>@{p.username}</span><p>{p.bio || 'Участник Kore'}</p></div><div className="social-person-actions"><button className="social-message-action" onClick={() => void startDirectChat(p)} disabled={busy}><MessageCircle size={15}/> Написать</button><button className={p.followed ? 'social-secondary' : 'social-follow'} onClick={() => void follow(p)}>{p.followed ? 'Вы подписаны' : <><UserPlus size={15}/> Подписаться</>}</button></div><button className="social-more" title="Заблокировать" onClick={() => void block(p.id)}><Lock size={15}/></button></article>)}{people.length === 0 && <div className="social-empty"><Users size={24}/><h3>Пока никого не найдено</h3><p>Попробуй изменить поисковый запрос.</p></div>}</div></section>}
    {area === 'messages' && <section className="social-chat"><aside><div className="social-chat-new"><input value={newChatUser} onChange={e => setNewChatUser(e.target.value)} placeholder="username для нового чата"/><button onClick={() => void startChat()} disabled={busy} title="Личный чат"><Plus size={16}/></button><button onClick={() => setShowGroupCreate(true)} disabled={busy} title="Создать группу"><Users size={16}/></button></div>{conversations.map(c => { const other = c.members?.find(m => m.user_id !== user.id)?.profiles; return <button key={c.id} className={activeConversation === c.id ? 'social-chat-item active' : 'social-chat-item'} onClick={() => setActiveConversation(c.id)}><Avatar profile={other} size={36}/><span><strong>{c.is_group ? c.title || 'Группа' : other?.display_name || 'Диалог'}</strong><small>{c.is_group ? `${c.members?.length || 0} участников` : `@${other?.username || ''}`}</small></span></button> })}</aside><div className="social-chat-body">{activeConversation ? <><div className="social-chat-topbar"><div className="social-chat-topbar-person">{selectedConversation?.is_group ? <span className="chat-group-avatar"><Users size={18}/></span> : <Avatar profile={selectedChatProfile} size={38}/>}<span><strong>{selectedChatTitle}</strong><small>{selectedChatSubtitle}</small></span></div><div className="chat-connection-label"><i/> Kore Messenger</div></div><div className="chat-messages-wrap"><div className="social-chat-messages" ref={messageScrollerRef} onScroll={handleMessageScroll}>{messages.map(m => <div className={m.sender_id === user.id ? 'social-bubble mine' : 'social-bubble'} key={m.id}><strong>{m.sender_id === user.id ? 'Ты' : m.profiles?.display_name}</strong>{m.message_type === 'sticker' && <div className="chat-sticker" role="img" aria-label="Стикер">{m.sticker_code || '✨'}</div>}{m.media_path && <ChatMedia path={m.media_path} animated={m.message_type === 'gif'}/>}{m.media_url && <img className="chat-media chat-media-gif" src={m.media_url} alt="GIF" loading="lazy" referrerPolicy="no-referrer"/>}{m.body && <p>{m.body}</p>}<small>{time(m.created_at)}</small><div className="message-reaction-row">{Object.entries((m.reactions || []).reduce((counts: Record<string, number>, reaction: MessageReaction) => { counts[reaction.emoji] = (counts[reaction.emoji] || 0) + 1; return counts }, {})).map(([emoji, count]) => <button type="button" key={emoji} className={(m.reactions || []).some((reaction: MessageReaction) => reaction.user_id === user.id && reaction.emoji === emoji) ? 'message-reaction-chip active' : 'message-reaction-chip'} onClick={() => void toggleMessageReaction(m.id, emoji)}>{emoji}<span>{count as number}</span></button>)}<button type="button" className="message-add-reaction" onClick={() => setReactionFor(reactionFor === m.id ? '' : m.id)} aria-label="Добавить реакцию"><SmilePlus size={14}/></button></div>{reactionFor === m.id && <div className="message-reaction-picker">{MESSAGE_REACTIONS.map(emoji => <button type="button" key={emoji} onClick={() => void toggleMessageReaction(m.id, emoji)} aria-label={`Поставить реакцию ${emoji}`}>{emoji}</button>)}</div>}</div>)}</div>{showJumpToLatest && <button type="button" className="chat-scroll-bottom" onClick={jumpToLatestMessage} title="К последнему сообщению" aria-label="Перейти к последнему сообщению"><ArrowDown size={19}/></button>}</div><div className="chat-compose-area">
                {messageImage && <div className="chat-attachment-preview"><ImagePlus size={15}/><span>{messageImage.name}</span><button type="button" onClick={() => setMessageImage(null)} aria-label="Убрать вложение"><X size={14}/></button></div>}
                {showStickerPicker && <div className="chat-sticker-picker" aria-label="Выбрать стикер">{MESSAGE_STICKERS.map(sticker => <button type="button" key={sticker} onClick={() => void sendSticker(sticker)} aria-label={`Отправить стикер ${sticker}`}>{sticker}</button>)}</div>}
                {showGifPicker && <>
                  <button type="button" className="chat-gif-backdrop" onClick={() => setShowGifPicker(false)} aria-label="Закрыть выбор GIF" />
                  <div className="chat-gif-picker" role="dialog" aria-modal="true" aria-labelledby="chat-gif-picker-title">
                    <div className="chat-gif-picker-head">
                      <div className="chat-gif-picker-titlebar">
                        <div className="chat-gif-picker-heading">
                          <strong id="chat-gif-picker-title">GIF для переписки</strong>
                          <small>Выбери анимацию и нажми на неё, чтобы отправить.</small>
                        </div>
                        <button type="button" className="chat-gif-close" onClick={() => setShowGifPicker(false)} aria-label="Закрыть GIF" title="Закрыть"><X size={19}/></button>
                      </div>
                      <div className="chat-gif-provider-tabs" role="tablist" aria-label="Источник GIF">
                        <button type="button" role="tab" aria-selected={gifProvider === 'giphy'} className={gifProvider === 'giphy' ? 'active' : ''} onClick={() => { setGifProvider('giphy'); setGifSearch(''); setGiphyCategory('Популярное'); setGiphyOffset(0); setGiphyItems([]) }}>GIPHY</button>
                        <button type="button" role="tab" aria-selected={gifProvider === 'library'} className={gifProvider === 'library' ? 'active' : ''} onClick={() => { setGifProvider('library'); setGifSearch('') }}>Подборка</button>
                      </div>
                      <input type="search" value={gifSearch} maxLength={50} onChange={e => { setGifSearch(e.target.value); setGiphyCategory('Поиск'); setGiphyOffset(0); setGiphyItems([]); setGiphyError('') }} onKeyDown={e => { if (e.key === 'Enter') rememberRecentGifSearch(gifSearch) }} placeholder={gifProvider === 'giphy' ? 'Найти GIF в GIPHY…' : 'Поиск в подборке…'} aria-label="Поиск GIF"/>
                    </div>
                    {gifProvider === 'giphy' ? <>
                      <div className="chat-gif-categories">{GIPHY_QUICK_CATEGORIES.map(category => <button type="button" key={category.label} className={giphyCategory === category.label ? 'active' : ''} onClick={() => { setGifSearch(''); setGiphyCategory(category.label); setGiphyOffset(0); setGiphyItems([]); setGiphyError('') }}>{category.label}</button>)}</div>
                      {recentGifSearches.length > 0 && <div className="chat-gif-recents"><span>Недавние запросы</span>{recentGifSearches.map(term => <button type="button" key={term} onClick={() => { setGifSearch(term); setGiphyCategory('Поиск'); setGiphyOffset(0); setGiphyItems([]); setGiphyError('') }}>{term}</button>)}</div>}
                      <div className="chat-gif-grid">{giphyItems.map(gif => <article className="chat-gif-tile giphy-gif-tile" key={gif.id}><button type="button" className="chat-gif-send" onClick={() => { pingGiphyAnalytics(gif.analytics?.onclick?.url); void sendGiphyGif(gif) }} disabled={messageUploading} title="Отправить GIF"><img src={gif.previewUrl} alt={gif.title} loading="lazy" referrerPolicy="no-referrer" onLoad={() => { if (!giphyOnloadTrackedRef.current.has(gif.id)) { giphyOnloadTrackedRef.current.add(gif.id); pingGiphyAnalytics(gif.analytics?.onload?.url) } }}/><strong>{gif.title}</strong></button><a href={gif.sourceUrl} target="_blank" rel="noreferrer">{gif.userName} · GIPHY</a></article>)}{giphyLoading && <p className="chat-gif-status">Загружаю GIF…</p>}{giphyError && <p className="chat-gif-empty">{giphyError} {!import.meta.env.VITE_GIPHY_API_KEY && <a href="https://developers.giphy.com/dashboard/" target="_blank" rel="noreferrer">Получить ключ GIPHY</a>}</p>}{!giphyLoading && !giphyError && giphyItems.length === 0 && <p className="chat-gif-empty">Ничего не найдено. Попробуй другой запрос.</p>}</div>
                      {giphyHasMore && <button type="button" className="chat-gif-load-more" onClick={() => setGiphyOffset(value => value + 24)} disabled={giphyLoading}>Показать ещё</button>}
                      <a className="giphy-powered" href="https://giphy.com/" target="_blank" rel="noreferrer"><span className="giphy-mark">GIPHY</span><strong>Powered by GIPHY</strong></a>
                    </> : <>
                      <div className="chat-gif-categories">{CHAT_GIF_CATEGORIES.map(category => <button type="button" key={category} className={gifCategory === category ? 'active' : ''} onClick={() => setGifCategory(category)}>{category}</button>)}</div>
                      <div className="chat-gif-grid">{visibleChatGifs.map(gif => <article className="chat-gif-tile" key={gif.id}><button type="button" className="chat-gif-send" onClick={() => void sendCatalogGif(gif)} disabled={messageUploading} title={`Отправить GIF: ${gif.title}`}><img src={gif.url} alt={gif.title} loading="lazy" referrerPolicy="no-referrer"/><strong>{gif.title}</strong></button><a href={gif.sourceUrl} target="_blank" rel="noreferrer">{gif.attribution} · {gif.license}</a></article>)}{visibleChatGifs.length === 0 && <p className="chat-gif-empty">Ничего не найдено. Попробуй другое слово.</p>}</div>
                      <small className="chat-gif-credit">Подборка с Wikimedia Commons. Открывай ссылку под GIF, чтобы посмотреть автора и условия лицензии.</small>
                    </>}
                    <details className="chat-gif-manual"><summary>Добавить свою GIF-ссылку</summary><form onSubmit={sendGif}><input type="url" value={gifUrl} onChange={e => setGifUrl(e.target.value)} placeholder="HTTPS-ссылка на GIF из GIPHY или Commons" required/><button type="submit" disabled={!gifUrl.trim() || messageUploading}>Отправить ссылку</button></form></details>
                  </div>
                </>}
                <form className="chat-composer" onSubmit={sendMessage}>
                  <label className="chat-tool-button" title="Прикрепить фото или GIF"><ImagePlus size={18}/><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e => { setMessageImage(e.target.files?.[0] || null); e.currentTarget.value = ''; setShowGifPicker(false); setShowStickerPicker(false) }}/></label>
                  <button type="button" className={showStickerPicker ? 'chat-tool-button active' : 'chat-tool-button'} onClick={() => { setShowStickerPicker(value => !value); setShowGifPicker(false) }} title="Стикеры"><Sticker size={18}/></button>
                  <button type="button" className={showGifPicker ? 'chat-tool-button active chat-gif-button' : 'chat-tool-button chat-gif-button'} onClick={() => { setShowGifPicker(value => !value); setShowStickerPicker(false); setGifProvider('giphy'); setGiphyOffset(0) }} title="GIF">GIF</button>
                  <input value={messageText} onChange={e => setMessageText(e.target.value)} placeholder="Написать сообщение…" maxLength={4000}/>
                  <button className="chat-send-button" disabled={(!messageText.trim() && !messageImage) || messageUploading}>{messageUploading ? '…' : <Send size={17}/>}</button>
                </form>
              </div></> : <div className="social-empty"><MessageCircle size={25}/><h3>Выбери диалог</h3><p>Начни новый разговор по username участника.</p></div>}</div></section>}
    {area === 'notifications' && <section className="social-section"><div className="social-section-title"><p>События, связанные с твоим аккаунтом.</p><button className="social-secondary" onClick={() => void markAllRead()}>Отметить всё прочитанным</button></div>{notices.map(n => <article className={`social-notice${n.read_at ? '' : ' unread'}`} key={n.id}><Avatar profile={n.actor} size={40}/><div><strong>{n.actor?.display_name || 'Участник Kore'}</strong><p>{({ follow: 'подписался на тебя', like: 'оценил твою публикацию', comment: 'прокомментировал публикацию', message: 'отправил тебе сообщение', message_reaction: 'отреагировал на твоё сообщение' } as Record<string,string>)[n.kind] || 'новое событие'}</p><small>{time(n.created_at)}</small></div></article>)}{notices.length === 0 && <div className="social-empty"><Bell size={24}/><h3>Пока тихо</h3><p>Здесь появятся уведомления о взаимодействиях.</p></div>}</section>}
    {area === 'settings' && <section className="social-section"><div className="social-own-profile"><Avatar profile={profile} size={54}/><div><h2>Настройки аккаунта</h2><span>@{profile.username}</span><p>Роль: {myRole}</p></div><button className="social-secondary" onClick={onEdit}>Профиль</button></div><PushSettings userId={user.id}/><div className="social-settings-row"><div><strong>Безопасность и жалобы</strong><p>Заблокированные аккаунты управляются через систему блокировок.</p></div></div>{['moderator','admin'].includes(myRole) && <Moderation userId={user.id}/>}</section>}
    {showCompose && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setShowCompose(false) }}><section className="edit-modal"><div className="modal-head"><div><div className="eyebrow">SHARE A THOUGHT</div><h2>Новая публикация</h2></div><button className="icon-button" onClick={() => setShowCompose(false)}><X size={18}/></button></div><form className="edit-form" onSubmit={createPost}><textarea value={draft} onChange={e => setDraft(e.target.value)} placeholder="О чём хочешь рассказать?" rows={6} maxLength={3000}/><small>{draft.length}/3000</small><label className="upload-avatar"><ImagePlus size={15}/> {postImage ? postImage.name : 'Добавить фото'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => setPostImage(e.target.files?.[0] || null)}/></label>{postImage && <button type="button" className="social-secondary" onClick={() => setPostImage(null)}>Убрать фото</button>}<button className="primary-button full" disabled={!draft.trim() || busy}>{busy ? 'Публикуем…' : 'Опубликовать'} <Send size={16}/></button></form></section></div>}
    {showGroupCreate && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget && !busy) setShowGroupCreate(false) }}><section className="edit-modal group-create-modal"><div className="modal-head"><div><div className="eyebrow">KORE MESSENGER</div><h2>Новая группа</h2><p>Создай общий чат и пригласи туда друзей.</p></div><button className="icon-button" onClick={() => setShowGroupCreate(false)} disabled={busy}><X size={18}/></button></div><form className="edit-form" onSubmit={createGroupChat}><label className="field-label">Название группы<input value={groupTitle} onChange={e => setGroupTitle(e.target.value)} placeholder="Например, Друзья" minLength={2} maxLength={60} required/></label><div className="group-member-heading"><strong>Участники</strong><span>{selectedGroupMembers.length} из 20 выбрано</span></div><div className="social-search group-member-search"><Search size={16}/><input value={groupSearch} onChange={e => setGroupSearch(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void loadPeople(groupSearch).catch(error => setError(err(error))) } }} placeholder="Найти участника по имени или username"/><button type="button" onClick={() => void loadPeople(groupSearch).catch(error => setError(err(error)))}>Найти</button></div><div className="group-member-list">{people.filter(p => { const q = groupSearch.trim().replace(/^@/, '').toLowerCase(); return !q || p.username.toLowerCase().includes(q) || p.display_name.toLowerCase().includes(q) }).map(p => <label className="group-member-option" key={p.id}><input type="checkbox" checked={selectedGroupMembers.some(member => member.id === p.id)} disabled={!selectedGroupMembers.some(member => member.id === p.id) && selectedGroupMembers.length >= 20} onChange={() => setSelectedGroupMembers(current => current.some(member => member.id === p.id) ? current.filter(member => member.id !== p.id) : [...current, p])}/><Avatar profile={p} size={36}/><span><strong>{p.display_name}</strong><small>@{p.username}</small></span></label>)}{people.filter(p => { const q = groupSearch.trim().replace(/^@/, '').toLowerCase(); return !q || p.username.toLowerCase().includes(q) || p.display_name.toLowerCase().includes(q) }).length === 0 && <div className="group-member-empty">Никого не найдено. Попробуй изменить запрос.</div>}</div>{selectedGroupMembers.length > 0 && <div className="group-selected-members"><span>Выбраны:</span>{selectedGroupMembers.map(member => <button type="button" key={member.id} onClick={() => setSelectedGroupMembers(current => current.filter(item => item.id !== member.id))}>{member.display_name}<X size={12}/></button>)}</div>}<p className="group-member-hint">Для группового чата выбери минимум двух других участников. Ты автоматически войдёшь в созданную группу вместе с ними.</p><button className="primary-button full" disabled={busy || groupTitle.trim().length < 2 || selectedGroupMembers.length < 2}>{busy ? 'Создаём группу…' : `Создать группу · ${selectedGroupMembers.length}`} <Users size={16}/></button></form></section></div>}
  </div>
}
function isInstalledKore(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean }
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
}

function decodeVapidKey(value: string): Uint8Array {
  const padding = '='.repeat((4 - value.length % 4) % 4)
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  return Uint8Array.from(raw, character => character.charCodeAt(0))
}

function PushSettings({ userId }: { userId: string }) {
  const [installed, setInstalled] = useState(false)
  const [supported, setSupported] = useState(false)
  const [subscribed, setSubscribed] = useState(false)
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')

  useEffect(() => {
    const installedNow = isInstalledKore()
    const canUsePush = installedNow && isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    setInstalled(installedNow)
    setSupported(canUsePush)
    if (!canUsePush) {
      setPermission(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)
      return
    }
    setPermission(Notification.permission)
    let live = true
    void (async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL)
        const subscription = await registration?.pushManager.getSubscription()
        if (live) setSubscribed(Boolean(subscription))
      } catch (error) {
        if (live) setStatus(err(error))
      }
    })()
    return () => { live = false }
  }, [])

  async function enablePush() {
    if (!installed) return setStatus('Сначала установи Kore на главный экран телефона и открой именно приложение.')
    if (!supported) return setStatus('На этом устройстве браузер не поддерживает push-уведомления для приложений.')
    const publicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim()
    if (!publicKey) return setStatus('Не настроен VITE_VAPID_PUBLIC_KEY в GitHub Actions → Variables.')
    setBusy(true)
    setStatus('')
    try {
      const granted = Notification.permission === 'granted' || await Notification.requestPermission() === 'granted'
      setPermission(Notification.permission)
      if (!granted) throw new Error('Разрешение на уведомления не выдано. Проверь настройки уведомлений устройства.')
      const existingRegistration = await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL)
      const registration = existingRegistration || await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
      await navigator.serviceWorker.ready
      const applicationServerKey = decodeVapidKey(publicKey)
      const existingSubscription = await registration.pushManager.getSubscription()

      let subscription = existingSubscription

      if (existingSubscription) {
        const currentKey = existingSubscription.options.applicationServerKey
        const currentKeyArray = currentKey ? new Uint8Array(currentKey) : null
        const expectedKeyArray = applicationServerKey

        const keysMatch = currentKeyArray !== null &&
          currentKeyArray.length === expectedKeyArray.length &&
          currentKeyArray.every((value, index) => value === expectedKeyArray[index])

        if (!keysMatch) {
          const { error: deleteError } = await db()
            .from('push_subscriptions')
            .delete()
            .eq('user_id', userId)
            .eq('endpoint', existingSubscription.endpoint)

          if (deleteError) throw deleteError

          await existingSubscription.unsubscribe()
          subscription = null
        }
      }

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: applicationServerKey as BufferSource,
        })
      }      
const serialized = subscription.toJSON()
      if (!serialized.keys?.p256dh || !serialized.keys?.auth) throw new Error('Браузер не вернул ключи push-подписки. Попробуй ещё раз.')
      const { error: saveError } = await db().from('push_subscriptions').upsert({
        user_id: userId,
        endpoint: subscription.endpoint,
        p256dh: serialized.keys.p256dh,
        auth: serialized.keys.auth,
        user_agent: navigator.userAgent.slice(0, 500),
        updated_at: new Date().toISOString(),
      }, { onConflict: 'endpoint' })
      if (saveError) {
        await subscription.unsubscribe()
        throw saveError
      }
      setSubscribed(true)
      setStatus('Готово! Уведомления Kore будут приходить на это устройство, даже когда приложение закрыто.')
    } catch (error) {
      setStatus(err(error))
    } finally {
      setBusy(false)
    }
  }

  async function disablePush() {
    setBusy(true)
    setStatus('')
    try {
      const registration = await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL)
      const subscription = await registration?.pushManager.getSubscription()
      if (subscription) {
        const { error: deleteError } = await db().from('push_subscriptions').delete().eq('user_id', userId).eq('endpoint', subscription.endpoint)
        if (deleteError) throw deleteError
        await subscription.unsubscribe()
      }
      setSubscribed(false)
      setStatus('Push-уведомления отключены на этом устройстве.')
    } catch (error) {
      setStatus(err(error))
    } finally {
      setBusy(false)
    }
  }

  return <section className="push-settings-card">
    <div className="push-settings-icon"><BellRing size={21}/></div>
    <div className="push-settings-content">
      <div className="eyebrow">НА ЭТОМ УСТРОЙСТВЕ</div>
      <h3>Push-уведомления Kore</h3>
      <p>Новые сообщения, подписки, реакции и комментарии. Push отправляется только на устройства, где Kore установлено как приложение и уведомления включены.</p>
      {!installed ? <div className="push-install-hint"><Smartphone size={17}/><span>Чтобы получать уведомления после закрытия Kore, сначала установи приложение на главный экран телефона, а затем открой его через иконку.</span></div> : !supported ? <p className="push-settings-status">Это устройство или браузер не поддерживает push-уведомления в установленном приложении.</p> : <>
        <p className="push-settings-status">{subscribed ? 'Уведомления включены на этом устройстве.' : permission === 'denied' ? 'Разрешение запрещено в настройках браузера или телефона.' : 'Уведомления пока выключены.'}</p>
        {subscribed ? <button className="social-secondary" onClick={() => void disablePush()} disabled={busy}>{busy ? 'Отключаем…' : 'Отключить на этом устройстве'}</button> : <button className="social-create" onClick={() => void enablePush()} disabled={busy || permission === 'denied'}><BellRing size={16}/>{busy ? 'Включаем…' : 'Включить уведомления'}</button>}
      </>}
      {status && <p className="push-settings-feedback" role="status">{status}</p>}
    </div>
  </section>
}

function ChatMedia({ path, animated = false }: { path: string; animated?: boolean }) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    setFailed(false)
    if (!supabase) return () => { live = false }
    supabase.storage.from('chat-media').createSignedUrl(path, 1800).then(({ data, error }) => {
      if (live) {
        setUrl(error ? '' : data?.signedUrl || '')
        setFailed(Boolean(error))
      }
    })
    return () => { live = false }
  }, [path])
  if (failed) return <div className="chat-media-failed">Не удалось загрузить вложение</div>
  if (!url) return <div className="chat-media-loading">Загружаем вложение…</div>
  return <img className={`chat-media${animated ? ' chat-media-gif' : ''}`} src={url} alt={animated ? 'GIF' : 'Фотография'} loading="lazy"/>
}

function SocialPostImage({ path }: { path: string }) { const [url,setUrl]=useState(''); useEffect(()=>{let live=true; supabase!.storage.from('post-media').createSignedUrl(path,1800).then(({data}:any)=>{if(live)setUrl(data?.signedUrl||'')});return()=>{live=false}},[path]); return url ? <img className="social-post-image" src={url} alt="Изображение публикации"/> : null }
function SparklesFallback() { return <span className="social-empty-star">✦</span> }
function Moderation({ userId }: { userId: string }) { const [reports, setReports] = useState<any[]>([]); const [note, setNote] = useState(''); useEffect(() => { let live = true; db().from('reports').select('*, reporter:profiles!reports_reporter_id_fkey(username)').eq('status','open').order('created_at',{ascending:false}).limit(100).then(({data,error}:any)=>{if(live){setReports(data||[]);if(error)setNote(error.message)}}); return () => {live=false} }, [userId]); async function resolve(id:string,status:string){const {error}=await db().from('reports').update({status,reviewed_by:userId,reviewed_at:new Date().toISOString()}).eq('id',id);if(error)setNote(error.message);else setReports(v=>v.filter(r=>r.id!==id))} return <div className="social-moderation"><h3>Очередь жалоб</h3>{note && <p>{note}</p>}{reports.map(r=><article key={r.id}><div><strong>{r.target_type} · {r.reason}</strong><small>От @{r.reporter?.username || 'участника'} · {time(r.created_at)}</small></div><button onClick={()=>void resolve(r.id,'dismissed')}>Отклонить</button><button onClick={()=>void resolve(r.id,'resolved')}>Решено</button></article>)}{reports.length===0 && <p>Открытых жалоб нет.</p>}</div> }
