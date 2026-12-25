/**
 * Hand-authored to match supabase/migrations. Once the Supabase CLI is set up
 * you can regenerate this with:
 *   npx supabase gen types typescript --project-id <ref> > lib/supabase/database.types.ts
 */

import type { BoardMove } from "@/lib/dice/board";
import type { DiceMode } from "@/lib/dice/config";
import type { DiceCard, DiceCurrent } from "@/lib/dice/logic";

export type MemberRole = "keeper" | "author";
export type LetterStatus = "sealed" | "opened";
export type MediaType = "image" | "video" | "audio";
export type UnlockType = "always" | "date" | "streak" | "manual";
export type ThemePref = "system" | "light" | "dark";
export type AwayKind = "working" | "playing" | "outside" | "sleeping" | "busy";
export type QuizPunishState = "choosing" | "chosen" | "approved" | "done";
export type QuizStatus = "preparing" | "playing" | "completed" | "cancelled";
export type DiceStatus = "lobby" | "playing" | "ended";
export type BoothStatus = "waiting" | "joined" | "shooting" | "completed";
export type TaskRepeat = "none" | "daily" | "weekly" | "monthly";
export type MeanwhileCategory = "question" | "pick" | "photo" | "song" | "creation" | "silly";
export type WatchStatus = "waiting" | "ready" | "watching" | "ended";
/** How the thing plays inside a Watch Room. Only youtube/file are controllable. */
export type WatchSourceKind = "youtube" | "file" | "embed";
/** A stop on "Sejauh Ini, Kita" where a Presence Note can be left. */
export type JourneyStop =
  | "beginning"
  | "along"
  | "little"
  | "hard"
  | "far"
  | "learned"
  | "now"
  | "ahead";

/** If I Could Hold Your Feelings — see migration 0018. */
export type HoldFeeling = "overwhelmed" | "alone" | "tired" | "racing" | "miss_you" | "comfort";
export type HoldNeed = "stay" | "loved" | "space" | "vent";
export type HoldTiming = "whenever" | "soon";
export type HoldStatus = "pending" | "opened" | "responded" | "continued" | "closed" | "expired";
export type HoldAction = "stay" | "warmth" | "listening" | "space";
export type HoldGesture = "wrap" | "glow" | "hand";
export type HoldAfter = "less_alone" | "longer" | "quiet";

/** stay, my love. — see migration 0020. */
export type StayGiftKind = "note" | "voice" | "object" | "comfort";
export type StayObjectKind = "flower" | "heart" | "star" | "crane" | "moon";
export type StayScene = "rain" | "night" | "morning";
export type StayLamp = "warm" | "dim" | "window";

/** her little moon. — see migration 0021. */
export type MoonMood = "calm" | "happy" | "sensitive" | "sad" | "irritable" | "anxious";
export type MoonFlow = "spotting" | "light" | "medium" | "heavy";
export type MoonNeed = "extra_care" | "company" | "cheer" | "space" | "help" | "share";
export type MoonReminderKind = "checkin" | "period" | "insights" | "custom";
// little words. (0022)
export type WorkType = "poetry" | "prose" | "letter" | "quote";
export type WorkStatus = "draft" | "finished";
export type WorkOrigin = "manual" | "muse" | "rewrite";
export type WordsLanguage = "id" | "en";
export type RevisionKind = "created" | "manual" | "rewrite" | "refine" | "restore";
export type OpenWhen = "miss_me" | "tired" | "reminder" | "birthday" | "courage" | "right_time" | "custom";
export type WordsAiKind = "generate" | "rewrite" | "refine" | "explain";


type Timestamps = {
  created_at: string;
  updated_at: string;
};

export type AdoreType =
  | "reason"
  | "open_when"
  | "through_my_eyes"
  | "thousand"
  | "surprise"
  | "remembered"
  | "another_universe"
  | "reasons_i_stay"
  | "future_wish"
  | "name_page"
  | "notification";
export type WishState = "someday" | "planned" | "in_progress" | "fulfilled";
export type AdoreStatus = "draft" | "published" | "archived";
export type WrappedHighlightType = "memorable" | "milestone" | "chapter" | "quote";
export type WrappedReaction = "remember" | "special" | "favorite" | "again";
export type AdoreReaction = "loved" | "emotional" | "smile" | "appreciated" | "favorite";

export type Database = {
  public: {
    Tables: {
      adore_contents: {
        Row: {
          id: string;
          space_id: string;
          author_id: string;
          content_type: AdoreType;
          title: string;
          subtitle: string | null;
          body: string;
          category: string | null;
          status: AdoreStatus;
          publish_at: string;
          opened_at: string | null;
          favorite: boolean;
          reaction: AdoreReaction | null;
          number: number | null;
          in_pool: boolean;
          repeat_allowed: boolean;
          song_track_id: string | null;
          wish_state: WishState | null;
          wish_note: string | null;
          fulfilled_at: string | null;
          target_date: string | null;
          notified_at: string | null;
          photo_path: string | null;
          audio_path: string | null;
          audio_seconds: number | null;
          reply_text: string | null;
          replied_at: string | null;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          author_id: string;
          content_type: AdoreType;
          title: string;
          subtitle?: string | null;
          body: string;
          category?: string | null;
          status?: AdoreStatus;
          publish_at?: string;
          in_pool?: boolean;
          repeat_allowed?: boolean;
          song_track_id?: string | null;
          wish_state?: WishState | null;
          target_date?: string | null;
          notified_at?: string | null;
          photo_path?: string | null;
          audio_path?: string | null;
          audio_seconds?: number | null;
        };
        // The keeper never updates directly — only via adore_mark.
        Update: Partial<Omit<Database["public"]["Tables"]["adore_contents"]["Insert"], "id" | "space_id" | "author_id">>;
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          display_name: string;
          nickname: string | null;
          birthday: string | null;
          avatar_path: string | null;
          timezone: string;
          theme: ThemePref;
          reduced_motion: boolean;
          notif_prefs: Record<string, unknown>;
          whatsapp: string | null;
        } & Timestamps;
        Insert: {
          id: string;
          display_name: string;
          nickname?: string | null;
          birthday?: string | null;
          avatar_path?: string | null;
          timezone?: string;
          theme?: ThemePref;
          reduced_motion?: boolean;
          notif_prefs?: Record<string, unknown>;
          whatsapp?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [];
      };
      spaces: {
        Row: { id: string; name: string; created_by: string } & Timestamps;
        Insert: { id?: string; name: string; created_by: string };
        Update: Partial<{ name: string }>;
        Relationships: [];
      };
      space_members: {
        Row: { space_id: string; user_id: string; role: MemberRole; created_at: string };
        Insert: { space_id: string; user_id: string; role: MemberRole };
        Update: Partial<{ role: MemberRole }>;
        Relationships: [];
      };
      letter_pool: {
        Row: {
          id: string;
          space_id: string;
          category: string;
          title: string | null;
          body: string;
          content_hash: string | null;
          author_id: string | null;
          used_on: string | null;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          category: string;
          title?: string | null;
          body: string;
          content_hash?: string | null;
          author_id?: string | null;
          used_on?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["letter_pool"]["Insert"]>;
        Relationships: [];
      };
      daily_letters: {
        Row: {
          id: string;
          space_id: string;
          recipient_id: string;
          letter_date: string;
          pool_id: string | null;
          category: string;
          title: string | null;
          body: string;
          status: LetterStatus;
          opened_at: string | null;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          recipient_id: string;
          letter_date: string;
          pool_id?: string | null;
          category: string;
          title?: string | null;
          body: string;
          status?: LetterStatus;
          opened_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["daily_letters"]["Insert"]>;
        Relationships: [];
      };
      direct_letters: {
        Row: {
          id: string;
          space_id: string;
          sender_id: string;
          recipient_id: string;
          title: string | null;
          body: string;
          song_track_id: string | null;
          song_title: string | null;
          song_image: string | null;
          batch_id: string | null;
          sort_index: number;
          status: LetterStatus;
          opened_at: string | null;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          sender_id: string;
          recipient_id: string;
          title?: string | null;
          body: string;
          song_track_id?: string | null;
          song_title?: string | null;
          song_image?: string | null;
          batch_id?: string | null;
          sort_index?: number;
          status?: LetterStatus;
          opened_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["direct_letters"]["Insert"]>;
        Relationships: [];
      };
      daily_ratings: {
        Row: {
          id: string;
          space_id: string;
          user_id: string;
          rating_date: string;
          score: number;
          mood: string | null;
          reason: string | null;
          note: string | null;
          notify_count: number;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          user_id: string;
          rating_date: string;
          score: number;
          mood?: string | null;
          reason?: string | null;
          note?: string | null;
          notify_count?: number;
        };
        Update: Partial<Database["public"]["Tables"]["daily_ratings"]["Insert"]>;
        Relationships: [];
      };
      daily_coloring: {
        Row: {
          id: string;
          space_id: string;
          user_id: string;
          rating_id: string;
          template_id: string;
          fills: Record<string, string>;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          user_id: string;
          rating_id: string;
          template_id: string;
          fills?: Record<string, string>;
        };
        Update: Partial<Database["public"]["Tables"]["daily_coloring"]["Insert"]>;
        Relationships: [];
      };
      away_status: {
        Row: {
          space_id: string;
          user_id: string;
          kind: AwayKind;
          active: boolean;
        } & Timestamps;
        Insert: {
          space_id: string;
          user_id: string;
          kind: AwayKind;
          active?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["away_status"]["Insert"]>;
        Relationships: [];
      };
      meanwhile_moments: {
        Row: {
          id: string;
          space_id: string;
          user_id: string;
          category: MeanwhileCategory;
          prompt: string;
          payload: Record<string, unknown>;
          shared: boolean;
          moment_date: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          space_id: string;
          user_id: string;
          category: MeanwhileCategory;
          prompt: string;
          payload?: Record<string, unknown>;
          shared?: boolean;
          moment_date: string;
        };
        Update: Partial<Database["public"]["Tables"]["meanwhile_moments"]["Insert"]>;
        Relationships: [];
      };
      photobooth_sessions: {
        Row: {
          id: string;
          space_id: string;
          creator_id: string;
          participant_id: string | null;
          status: BoothStatus;
          frame_id: string;
          shot_count: number;
          expires_at: string;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          creator_id: string;
          participant_id?: string | null;
          status?: BoothStatus;
          frame_id?: string;
          shot_count?: number;
          expires_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["photobooth_sessions"]["Insert"]>;
        Relationships: [];
      };
      photobooth_photos: {
        Row: {
          session_id: string;
          user_id: string;
          shot_index: number;
          storage_path: string;
          created_at: string;
        };
        Insert: {
          session_id: string;
          user_id: string;
          shot_index: number;
          storage_path: string;
        };
        Update: Partial<Database["public"]["Tables"]["photobooth_photos"]["Insert"]>;
        Relationships: [];
      };
      presence_days: {
        Row: {
          space_id: string;
          user_id: string;
          day: string;
          created_at: string;
        };
        Insert: {
          space_id: string;
          user_id: string;
          day: string;
        };
        Update: Partial<Database["public"]["Tables"]["presence_days"]["Insert"]>;
        Relationships: [];
      };
      flame_recoveries: {
        Row: {
          id: string;
          space_id: string;
          day: string;
          restored_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          space_id: string;
          day: string;
          restored_by: string;
        };
        Update: Partial<Database["public"]["Tables"]["flame_recoveries"]["Insert"]>;
        Relationships: [];
      };
      daily_activities: {
        Row: {
          id: string;
          space_id: string;
          user_id: string;
          activity_date: string;
          title: string;
          description: string | null;
          location: string | null;
          visibility: "shared" | "private";
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          user_id: string;
          activity_date: string;
          title: string;
          description?: string | null;
          location?: string | null;
          visibility?: "shared" | "private";
        };
        Update: Partial<Database["public"]["Tables"]["daily_activities"]["Insert"]>;
        Relationships: [];
      };
      media: {
        Row: {
          id: string;
          space_id: string;
          owner_id: string;
          type: MediaType;
          storage_path: string;
          mime: string;
          size_bytes: number;
          width: number | null;
          height: number | null;
          duration: number | null;
          alt_text: string | null;
          activity_id: string | null;
          memory_id: string | null;
          message_id: string | null;
          rating_id: string | null;
          album_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          space_id: string;
          owner_id: string;
          type: MediaType;
          storage_path: string;
          mime: string;
          size_bytes: number;
          width?: number | null;
          height?: number | null;
          duration?: number | null;
          alt_text?: string | null;
          activity_id?: string | null;
          memory_id?: string | null;
          message_id?: string | null;
          rating_id?: string | null;
          album_id?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["media"]["Insert"]>;
        Relationships: [];
      };
      albums: {
        Row: {
          id: string;
          space_id: string;
          title: string;
          created_by: string | null;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          title: string;
          created_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["albums"]["Insert"]>;
        Relationships: [];
      };
      our_memories: {
        Row: {
          id: string;
          space_id: string;
          title: string;
          description: string | null;
          memory_date: string | null;
          sort_order: number;
          is_featured: boolean;
          created_by: string;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          title: string;
          description?: string | null;
          memory_date?: string | null;
          sort_order?: number;
          is_featured?: boolean;
          created_by: string;
        };
        Update: Partial<Database["public"]["Tables"]["our_memories"]["Insert"]>;
        Relationships: [];
      };
      special_messages: {
        Row: {
          id: string;
          space_id: string;
          recipient_id: string;
          author_id: string;
          title: string;
          body: string;
          unlock_type: UnlockType;
          unlock_value: Record<string, unknown>;
          opened_at: string | null;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          recipient_id: string;
          author_id: string;
          title: string;
          body: string;
          unlock_type?: UnlockType;
          unlock_value?: Record<string, unknown>;
          opened_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["special_messages"]["Insert"]>;
        Relationships: [];
      };
      night_reflections: {
        Row: {
          id: string;
          space_id: string;
          user_id: string;
          reflection_date: string;
          q_today: string | null;
          q_smile: string | null;
          q_hard: string | null;
          q_release: string | null;
          q_grateful: string | null;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          user_id: string;
          reflection_date: string;
          q_today?: string | null;
          q_smile?: string | null;
          q_hard?: string | null;
          q_release?: string | null;
          q_grateful?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["night_reflections"]["Insert"]>;
        Relationships: [];
      };
      tasks: {
        Row: {
          id: string;
          space_id: string;
          created_by: string;
          /** null = "both of us". */
          assigned_to: string | null;
          title: string;
          note: string | null;
          emoji: string | null;
          due_date: string;
          due_time: string | null;
          started_at: string | null;
          repeat_kind: TaskRepeat;
          notify_whatsapp: boolean;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          created_by: string;
          assigned_to?: string | null;
          title: string;
          note?: string | null;
          emoji?: string | null;
          due_date: string;
          due_time?: string | null;
          started_at?: string | null;
          repeat_kind?: TaskRepeat;
          notify_whatsapp?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["tasks"]["Insert"]>;
        Relationships: [];
      };
      task_completions: {
        Row: { task_id: string; user_id: string; completed_at: string };
        Insert: { task_id: string; user_id: string; completed_at?: string };
        Update: Partial<Database["public"]["Tables"]["task_completions"]["Insert"]>;
        Relationships: [];
      };
      task_reminders: {
        Row: {
          id: string;
          task_id: string;
          space_id: string;
          remind_at: string;
          offset_days: number | null;
          remind_time: string;
          sent_at: string | null;
          dismissed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          task_id: string;
          space_id: string;
          remind_at: string;
          offset_days?: number | null;
          remind_time?: string;
          sent_at?: string | null;
          dismissed_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["task_reminders"]["Insert"]>;
        Relationships: [];
      };
      watch_rooms: {
        Row: {
          id: string;
          space_id: string;
          host_id: string;
          guest_id: string | null;
          status: WatchStatus;
          source_kind: WatchSourceKind;
          source_url: string;
          video_id: string | null;
          title: string;
          subtitle: string | null;
          poster_url: string | null;
          is_playing: boolean;
          position_seconds: number;
          position_at: string;
          duration_seconds: number | null;
          updated_by: string | null;
          started_at: string | null;
          ended_at: string | null;
          expires_at: string;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          host_id: string;
          guest_id?: string | null;
          status?: WatchStatus;
          source_kind: WatchSourceKind;
          source_url: string;
          video_id?: string | null;
          title: string;
          subtitle?: string | null;
          poster_url?: string | null;
          is_playing?: boolean;
          position_seconds?: number;
          position_at?: string;
          duration_seconds?: number | null;
          updated_by?: string | null;
          started_at?: string | null;
          ended_at?: string | null;
          expires_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["watch_rooms"]["Insert"]>;
        Relationships: [];
      };
      watch_messages: {
        Row: {
          id: string;
          room_id: string;
          space_id: string;
          user_id: string;
          body: string;
          reply_to: string | null;
          at_seconds: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          room_id: string;
          space_id: string;
          user_id: string;
          body: string;
          reply_to?: string | null;
          at_seconds?: number | null;
        };
        Update: Partial<Database["public"]["Tables"]["watch_messages"]["Insert"]>;
        Relationships: [];
      };
      watch_reactions: {
        Row: {
          id: string;
          room_id: string;
          space_id: string;
          user_id: string;
          emoji: string;
          at_seconds: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          room_id: string;
          space_id: string;
          user_id: string;
          emoji: string;
          at_seconds?: number | null;
        };
        Update: Partial<Database["public"]["Tables"]["watch_reactions"]["Insert"]>;
        Relationships: [];
      };
      watch_memories: {
        Row: {
          id: string;
          space_id: string;
          room_id: string | null;
          created_by: string;
          title: string;
          subtitle: string | null;
          source_kind: WatchSourceKind;
          source_url: string | null;
          poster_url: string | null;
          watched_date: string;
          minutes: number;
          message_count: number;
          reaction_count: number;
          note: string | null;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          room_id?: string | null;
          created_by: string;
          title: string;
          subtitle?: string | null;
          source_kind: WatchSourceKind;
          source_url?: string | null;
          poster_url?: string | null;
          watched_date: string;
          minutes?: number;
          message_count?: number;
          reaction_count?: number;
          note?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["watch_memories"]["Insert"]>;
        Relationships: [];
      };
      journey_notes: {
        Row: {
          id: string;
          space_id: string;
          author_id: string;
          stop: JourneyStop;
          body: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          space_id: string;
          author_id: string;
          stop: JourneyStop;
          body: string;
        };
        Update: Partial<Database["public"]["Tables"]["journey_notes"]["Insert"]>;
        Relationships: [];
      };
      journey_knowings: {
        Row: {
          id: string;
          space_id: string;
          author_id: string;
          about_id: string;
          emoji: string;
          label: string;
          body: string;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          author_id: string;
          about_id: string;
          emoji: string;
          label: string;
          body: string;
        };
        Update: Partial<Database["public"]["Tables"]["journey_knowings"]["Insert"]>;
        Relationships: [];
      };
      hold_sessions: {
        Row: {
          id: string;
          space_id: string;
          sender_id: string;
          recipient_id: string;
          feeling: HoldFeeling;
          need: HoldNeed;
          timing: HoldTiming;
          shared_intensity: number | null;
          shared_context: string | null;
          status: HoldStatus;
          round: number;
          after_choice: HoldAfter | null;
          kept: boolean;
          client_key: string;
          notified_at: string | null;
          opened_at: string | null;
          responded_at: string | null;
          closed_at: string | null;
          expires_at: string;
        } & Timestamps;
        // Writes go through the hold_* functions only (no insert/update RLS).
        Insert: never;
        Update: { notified_at?: string | null };
        Relationships: [];
      };
      hold_private: {
        Row: {
          session_id: string;
          owner_id: string;
          intensity: number | null;
          context: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      hold_replies: {
        Row: {
          id: string;
          session_id: string;
          author_id: string;
          round: number;
          kind: "support" | "followup";
          action: HoldAction | null;
          gesture: HoldGesture | null;
          message: string | null;
          client_key: string;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      devices: {
        Row: {
          id: string;
          user_id: string;
          space_id: string;
          token_hash: string;
          fcm_token: string | null;
          label: string | null;
          private_mode: boolean;
          created_at: string;
          last_seen_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          space_id: string;
          token_hash: string;
          fcm_token?: string | null;
          label?: string | null;
          private_mode?: boolean;
        };
        Update: { private_mode?: boolean; label?: string | null; fcm_token?: string | null; last_seen_at?: string | null };
        Relationships: [];
      };
      glimpses: {
        Row: {
          id: string;
          space_id: string;
          sender_id: string;
          recipient_id: string;
          photo_path: string;
          caption: string | null;
          created_at: string;
          seen_at: string | null;
        };
        Insert: {
          id?: string;
          space_id: string;
          sender_id: string;
          recipient_id: string;
          photo_path: string;
          caption?: string | null;
        };
        // Seen goes through glimpse_seen.
        Update: never;
        Relationships: [];
      };
      stay_gifts: {
        Row: {
          id: string;
          space_id: string;
          sender_id: string;
          recipient_id: string;
          kind: StayGiftKind;
          object_kind: StayObjectKind | null;
          body: string | null;
          audio_path: string | null;
          audio_mime: string | null;
          audio_seconds: number | null;
          opened_at: string | null;
          put_away_at: string | null;
          edited_at: string | null;
          notified_at: string | null;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          sender_id: string;
          recipient_id: string;
          kind: StayGiftKind;
          object_kind?: StayObjectKind | null;
          body?: string | null;
          audio_path?: string | null;
          audio_mime?: string | null;
          audio_seconds?: number | null;
        };
        // After delivery, changes go through stay_open / stay_put_away / stay_edit.
        Update: { notified_at?: string | null };
        Relationships: [];
      };
      stay_rooms: {
        Row: {
          user_id: string;
          space_id: string;
          scene: StayScene;
          lamp: StayLamp;
          show_character: boolean;
          calm_motion: boolean;
          intro_seen_at: string | null;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          space_id: string;
          scene?: StayScene;
          lamp?: StayLamp;
          show_character?: boolean;
          calm_motion?: boolean;
          intro_seen_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["stay_rooms"]["Insert"]>;
        Relationships: [];
      };
      moon_periods: {
        Row: { id: string; user_id: string; space_id: string; start_date: string; end_date: string | null } & Timestamps;
        Insert: { id?: string; user_id: string; space_id: string; start_date: string; end_date?: string | null };
        Update: { start_date?: string; end_date?: string | null };
        Relationships: [];
      };
      moon_checkins: {
        Row: {
          id: string;
          user_id: string;
          space_id: string;
          day: string;
          cramps: number | null;
          headache: boolean;
          nausea: boolean;
          vomiting: boolean;
          fatigue: boolean;
          mood: MoonMood | null;
          energy: number | null;
          flow: MoonFlow | null;
          note: string | null;
        } & Timestamps;
        Insert: {
          id?: string;
          user_id: string;
          space_id: string;
          day: string;
          cramps?: number | null;
          headache?: boolean;
          nausea?: boolean;
          vomiting?: boolean;
          fatigue?: boolean;
          mood?: MoonMood | null;
          energy?: number | null;
          flow?: MoonFlow | null;
          note?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["moon_checkins"]["Insert"]>;
        Relationships: [];
      };
      moon_share: {
        Row: {
          user_id: string;
          space_id: string;
          share_phase: boolean;
          share_symptoms: boolean;
          partner_heads_up: boolean;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          space_id: string;
          share_phase?: boolean;
          share_symptoms?: boolean;
          partner_heads_up?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["moon_share"]["Insert"]>;
        Relationships: [];
      };
      moon_reminders: {
        Row: {
          id: string;
          user_id: string;
          space_id: string;
          kind: MoonReminderKind;
          label: string | null;
          at_time: string;
          enabled: boolean;
          whatsapp: boolean;
          dismissed_on: string | null;
          sent_on: string | null;
        } & Timestamps;
        Insert: {
          id?: string;
          user_id: string;
          space_id: string;
          kind: MoonReminderKind;
          label?: string | null;
          at_time: string;
          enabled?: boolean;
          whatsapp?: boolean;
          dismissed_on?: string | null;
          sent_on?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["moon_reminders"]["Insert"]>;
        Relationships: [];
      };
      moon_care_requests: {
        Row: {
          id: string;
          space_id: string;
          user_id: string;
          recipient_id: string;
          need: MoonNeed;
          message: string | null;
          acked_at: string | null;
          closed_at: string | null;
          created_at: string;
        };
        Insert: { id?: string; space_id: string; user_id: string; recipient_id: string; need: MoonNeed; message?: string | null };
        // After sending, only moon_care_ack / moon_care_close change it.
        Update: never;
        Relationships: [];
      };
      literary_works: {
        Row: {
          id: string;
          space_id: string;
          author_id: string;
          title: string;
          content: string;
          work_type: WorkType;
          style: string | null;
          theme: string | null;
          genre: string | null;
          mood: string | null;
          language: WordsLanguage;
          literary_depth: number | null;
          status: WorkStatus;
          origin: WorkOrigin;
          is_favorite: boolean;
        } & Timestamps;
        Insert: {
          id?: string;
          space_id: string;
          author_id: string;
          title?: string;
          content?: string;
          work_type?: WorkType;
          style?: string | null;
          theme?: string | null;
          genre?: string | null;
          mood?: string | null;
          language?: WordsLanguage;
          literary_depth?: number | null;
          status?: WorkStatus;
          origin?: WorkOrigin;
          is_favorite?: boolean;
        };
        Update: Partial<Omit<Database["public"]["Tables"]["literary_works"]["Insert"], "id" | "space_id" | "author_id">>;
        Relationships: [];
      };
      literary_revisions: {
        Row: {
          id: string;
          work_id: string;
          author_id: string;
          title: string;
          content: string;
          kind: RevisionKind;
          transformation: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          work_id: string;
          author_id: string;
          title?: string;
          content: string;
          kind: RevisionKind;
          transformation?: string | null;
        };
        Update: never;
        Relationships: [];
      };
      literary_deliveries: {
        Row: {
          id: string;
          space_id: string;
          work_id: string | null;
          sender_id: string;
          recipient_id: string;
          title: string;
          content: string;
          work_type: WorkType;
          genre: string | null;
          mood: string | null;
          language: WordsLanguage;
          intro: string | null;
          open_when: OpenWhen | null;
          open_when_label: string | null;
          unlock_at: string | null;
          reply_to: string | null;
          opened_at: string | null;
          recipient_favorite: boolean;
          recipient_archived: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          space_id: string;
          work_id?: string | null;
          sender_id: string;
          recipient_id: string;
          title?: string;
          content: string;
          work_type: WorkType;
          genre?: string | null;
          mood?: string | null;
          language?: WordsLanguage;
          intro?: string | null;
          open_when?: OpenWhen | null;
          open_when_label?: string | null;
          unlock_at?: string | null;
          reply_to?: string | null;
        };
        // After giving, only words_open / words_mark change it.
        Update: never;
        Relationships: [];
      };
      literary_lines: {
        Row: {
          id: string;
          space_id: string;
          user_id: string;
          text: string;
          work_id: string | null;
          delivery_id: string | null;
          source_title: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          space_id: string;
          user_id: string;
          text: string;
          work_id?: string | null;
          delivery_id?: string | null;
          source_title?: string | null;
        };
        Update: never;
        Relationships: [];
      };
      literary_ai_usage: {
        Row: { id: string; user_id: string; kind: WordsAiKind; created_at: string };
        Insert: { id?: string; user_id: string; kind: WordsAiKind };
        Update: never;
        Relationships: [];
      };
      tags: {
        Row: { id: string; space_id: string; name: string; created_at: string };
        Insert: { id?: string; space_id: string; name: string };
        Update: Partial<{ name: string }>;
        Relationships: [];
      };
      quiz_games: {
        Row: {
          id: string;
          space_id: string;
          created_by: string;
          status: QuizStatus;
          tone: "sweet" | "playful" | "savage";
          round: number;
          created_at: string;
          started_at: string | null;
          completed_at: string | null;
          punish_options: string[] | null;
          punish_choice: string | null;
          punish_state: QuizPunishState | null;
        };
        Insert: {
          id?: string;
          space_id: string;
          created_by: string;
          status?: QuizStatus;
          tone?: "sweet" | "playful" | "savage";
          round?: number;
          started_at?: string | null;
          completed_at?: string | null;
          punish_options?: string[] | null;
          punish_choice?: string | null;
          punish_state?: QuizPunishState | null;
        };
        Update: Partial<Database["public"]["Tables"]["quiz_games"]["Insert"]>;
        Relationships: [];
      };
      quiz_sheets: {
        Row: {
          game_id: string;
          owner_id: string;
          answers: { a: string; d: string[] }[];
          option_order: number[][] | null;
          locked_at: string | null;
          updated_at: string;
        };
        Insert: {
          game_id: string;
          owner_id: string;
          answers?: { a: string; d: string[] }[];
          option_order?: number[][] | null;
          locked_at?: string | null;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["quiz_sheets"]["Insert"]>;
        Relationships: [];
      };
      quiz_picks: {
        Row: { game_id: string; guesser_id: string; idx: number; choice: number; correct: boolean; created_at: string };
        Insert: { game_id: string; guesser_id: string; idx: number; choice: number; correct: boolean };
        Update: never;
        Relationships: [];
      };
      dice_games: {
        Row: {
          id: string;
          space_id: string;
          created_by: string;
          mode: DiceMode;
          status: DiceStatus;
          turn_user: string | null;
          current: DiceCurrent | null;
          seen: string[];
          version: number;
          done_count: number;
          skip_count: number;
          created_at: string;
          started_at: string | null;
          ended_at: string | null;
          kind: "free" | "board";
          positions: Record<string, number>;
          last_move: BoardMove | null;
          winner: string | null;
          prize: string | null;
          prize_done: boolean;
        };
        Insert: {
          id?: string;
          space_id: string;
          created_by: string;
          mode?: DiceMode;
          status?: DiceStatus;
          turn_user?: string | null;
          current?: DiceCurrent | null;
          seen?: string[];
          version?: number;
          done_count?: number;
          skip_count?: number;
          started_at?: string | null;
          ended_at?: string | null;
          kind?: "free" | "board";
          positions?: Record<string, number>;
          last_move?: BoardMove | null;
          winner?: string | null;
          prize?: string | null;
          prize_done?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["dice_games"]["Insert"]>;
        Relationships: [];
      };
      dice_players: {
        Row: { game_id: string; user_id: string; ready_at: string | null; seen_at: string };
        Insert: { game_id: string; user_id: string; ready_at?: string | null; seen_at?: string };
        Update: Partial<{ ready_at: string | null; seen_at: string }>;
        Relationships: [];
      };
      dice_turns: {
        Row: {
          id: string;
          game_id: string;
          space_id: string;
          player_id: string;
          face: number | null;
          category: string;
          wild: string | null;
          cards: DiceCard[];
          answer: string | null;
          partner_answer: string | null;
          status: "done" | "skipped";
          created_at: string;
        };
        Insert: {
          id?: string;
          game_id: string;
          space_id: string;
          player_id: string;
          face?: number | null;
          category: string;
          wild?: string | null;
          cards?: DiceCard[];
          answer?: string | null;
          partner_answer?: string | null;
          status: "done" | "skipped";
        };
        Update: never;
        Relationships: [];
      };
      dice_custom: {
        Row: {
          id: string;
          space_id: string;
          author_id: string;
          category: string;
          modes: string[];
          kind: "a" | "x";
          text: string;
          secret: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          space_id: string;
          author_id: string;
          category: string;
          modes?: string[];
          kind?: "a" | "x";
          text: string;
          secret?: boolean;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["dice_custom"]["Insert"]>;
        Relationships: [];
      };
      dice_memories: {
        Row: {
          id: string;
          space_id: string;
          turn_id: string | null;
          game_id: string | null;
          saved_by: string;
          player_id: string | null;
          category: string;
          challenge: string;
          answer: string | null;
          partner_answer: string | null;
          note: string | null;
          favorite: boolean;
          played_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          space_id: string;
          turn_id?: string | null;
          game_id?: string | null;
          saved_by: string;
          player_id?: string | null;
          category: string;
          challenge: string;
          answer?: string | null;
          partner_answer?: string | null;
          note?: string | null;
          favorite?: boolean;
          played_at?: string;
        };
        Update: Partial<{ note: string | null; favorite: boolean }>;
        Relationships: [];
      };
      time_capsules: {
        Row: {
          id: string;
          space_id: string;
          created_by: string;
          title: string;
          open_on: string;
          opened_at: string | null;
          created_at: string;
        };
        Insert: { id?: string; space_id: string; created_by: string; title: string; open_on: string };
        Update: never;
        Relationships: [];
      };
      capsule_items: {
        Row: {
          id: string;
          capsule_id: string;
          space_id: string;
          author_id: string;
          kind: "note" | "wish";
          body: string | null;
          photo_path: string | null;
          audio_path: string | null;
          audio_seconds: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          capsule_id: string;
          space_id: string;
          author_id: string;
          kind: "note" | "wish";
          body?: string | null;
          photo_path?: string | null;
          audio_path?: string | null;
          audio_seconds?: number | null;
        };
        Update: never;
        Relationships: [];
      };
      memory_sides: {
        Row: {
          memory_id: string;
          space_id: string;
          author_id: string;
          body: string;
          created_at: string;
          updated_at: string;
        };
        Insert: { memory_id: string; space_id: string; author_id: string; body: string; updated_at?: string };
        Update: Partial<{ body: string; updated_at: string }>;
        Relationships: [];
      };
      takeover_days: {
        Row: {
          id: string;
          space_id: string;
          created_by: string;
          day: string;
          app_name: string;
          accent: "rose" | "latte" | "abu" | "lilac";
          greeting: string;
          notes: Partial<Record<"home" | "diary" | "calendar" | "profile" | "letter", string>>;
          closing: string | null;
          created_at: string;
        };
        Insert: {
          space_id: string;
          created_by: string;
          day: string;
          app_name: string;
          accent?: "rose" | "latte" | "abu" | "lilac";
          greeting: string;
          notes?: Partial<Record<"home" | "diary" | "calendar" | "profile" | "letter", string>>;
          closing?: string | null;
        };
        Update: Partial<{
          day: string;
          app_name: string;
          accent: "rose" | "latte" | "abu" | "lilac";
          greeting: string;
          notes: Partial<Record<"home" | "diary" | "calendar" | "profile" | "letter", string>>;
          closing: string | null;
        }>;
        Relationships: [];
      };
      annual_wrapped: {
        Row: {
          id: string;
          space_id: string;
          year: number;
          status: "upcoming" | "live" | "finalized";
          opened_at: string | null;
          finalized_at: string | null;
          snapshot: unknown;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          space_id: string;
          year: number;
          status?: "upcoming" | "live" | "finalized";
          opened_at?: string | null;
          finalized_at?: string | null;
          snapshot?: unknown;
        };
        Update: Partial<{
          status: "upcoming" | "live" | "finalized";
          opened_at: string | null;
          finalized_at: string | null;
          snapshot: unknown;
          updated_at: string;
        }>;
        Relationships: [];
      };
      annual_wrapped_highlights: {
        Row: {
          id: string;
          wrapped_id: string;
          source_type: "footprint" | "custom";
          source_id: string | null;
          highlight_type: WrappedHighlightType;
          selected_by: string;
          title: string | null;
          happened_on: string | null;
          quote_text: string | null;
          created_at: string;
        };
        Insert: {
          wrapped_id: string;
          source_type: "footprint" | "custom";
          source_id?: string | null;
          highlight_type: WrappedHighlightType;
          selected_by: string;
          title?: string | null;
          happened_on?: string | null;
          quote_text?: string | null;
        };
        Update: never;
        Relationships: [];
      };
      annual_wrapped_responses: {
        Row: {
          id: string;
          wrapped_id: string;
          user_id: string;
          question_key: string;
          answer: string;
          visibility: "private" | "shared";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          wrapped_id: string;
          user_id: string;
          question_key: string;
          answer: string;
          visibility?: "private" | "shared";
          updated_at?: string;
        };
        Update: Partial<{ answer: string; visibility: "private" | "shared"; updated_at: string }>;
        Relationships: [];
      };
      annual_wrapped_views: {
        Row: {
          id: string;
          wrapped_id: string;
          user_id: string;
          last_page: number;
          completed_at: string | null;
          last_opened_at: string;
        };
        Insert: {
          wrapped_id: string;
          user_id: string;
          last_page?: number;
          completed_at?: string | null;
          last_opened_at?: string;
        };
        Update: Partial<{ last_page: number; completed_at: string | null; last_opened_at: string }>;
        Relationships: [];
      };
      annual_wrapped_reactions: {
        Row: {
          id: string;
          wrapped_id: string;
          user_id: string;
          page_key: string;
          reaction_type: WrappedReaction;
          created_at: string;
        };
        Insert: { wrapped_id: string; user_id: string; page_key: string; reaction_type: WrappedReaction };
        Update: Partial<{ reaction_type: WrappedReaction }>;
        Relationships: [];
      };
      annual_wrapped_exports: {
        Row: { id: string; wrapped_id: string; user_id: string; export_type: string; created_at: string };
        Insert: { wrapped_id: string; user_id: string; export_type: string };
        Update: never;
        Relationships: [];
      };
      activity_tags: {
        Row: { activity_id: string; tag_id: string };
        Insert: { activity_id: string; tag_id: string };
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      capsule_counts: {
        Args: { p_space: string };
        Returns: { capsule_id: string; author_id: string; n: number }[];
      };
      capsule_open: { Args: { p_id: string }; Returns: undefined };
      memory_side_authors: {
        Args: { p_space: string };
        Returns: { memory_id: string; author_id: string }[];
      };
      adore_mark: {
        Args: { p_id: string; p_favorite: boolean | null; p_reaction: string | null };
        Returns: undefined;
      };
      adore_wish: {
        Args: { p_id: string; p_state: WishState; p_note: string | null };
        Returns: undefined;
      };
      adore_reply: {
        Args: { p_id: string; p_text: string };
        Returns: undefined;
      };
      adore_sealed: {
        Args: { p_space: string };
        Returns: { id: string; content_type: AdoreType; category: string | null; publish_at: string }[];
      };
      hold_create: {
        Args: {
          p_space: string;
          p_feeling: HoldFeeling;
          p_intensity: number | null;
          p_share_intensity: boolean;
          p_need: HoldNeed;
          p_context: string | null;
          p_share_context: boolean;
          p_timing: HoldTiming;
          p_client_key: string;
        };
        Returns: { id: string; created: boolean };
      };
      hold_open: { Args: { p_session: string }; Returns: undefined };
      hold_respond: {
        Args: {
          p_session: string;
          p_action: HoldAction;
          p_gesture: HoldGesture | null;
          p_message: string | null;
          p_client_key: string;
        };
        Returns: { id: string; duplicate: boolean };
      };
      hold_after: {
        Args: {
          p_session: string;
          p_choice: HoldAfter;
          p_new_need: HoldNeed | null;
          p_followup: string | null;
          p_keep: boolean;
          p_client_key: string;
        };
        Returns: undefined;
      };
      hold_close: { Args: { p_session: string; p_keep: boolean }; Returns: undefined };
      hold_set_kept: { Args: { p_session: string; p_keep: boolean }; Returns: undefined };
      hold_tidy: { Args: { p_space: string }; Returns: undefined };
      stay_open: { Args: { p_gift: string }; Returns: undefined };
      glimpse_seen: { Args: { p_glimpse: string }; Returns: undefined };
      moon_care_ack: { Args: { p_request: string }; Returns: undefined };
      moon_care_close: { Args: { p_request: string }; Returns: undefined };
      moon_partner_view: { Args: { p_space: string }; Returns: unknown };
      stay_put_away: { Args: { p_gift: string; p_away: boolean }; Returns: undefined };
      stay_edit: { Args: { p_gift: string; p_body: string | null }; Returns: undefined };
      words_open: { Args: { p_delivery: string }; Returns: undefined };
      words_mark: {
        Args: { p_delivery: string; p_favorite: boolean | null; p_archived: boolean | null };
        Returns: undefined;
      };
      words_sealed: {
        Args: { p_space: string };
        Returns: {
          id: string;
          sender_id: string;
          open_when: OpenWhen | null;
          open_when_label: string | null;
          unlock_at: string;
          created_at: string;
        }[];
      };
    };
    Enums: Record<string, never>;
  };
};
