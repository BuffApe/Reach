// The app views the prototype's scenes show, by name (prototype/scenes.ts): Home, Settings and
// sign-in, and the design system's showcase (design/showcase.ts): a view per BuffCore app component
// and per component of Reach's own (design/components).
export { SettingsView, SignInView } from '@buffcore/app-shell/prototype';
export * from '@buffcore/app-shell/showcase';
export { ReachView as ReachViewExtension } from 'reach-extension/app';
export { ApprovalCardShowcase } from '../../../../design/components/ApprovalCard.showcase.tsx';
export { BalanceChipShowcase } from '../../../../design/components/BalanceChip.showcase.tsx';
export { CardShowcase } from '../../../../design/components/Card.showcase.tsx';
export { ChoiceNavShowcase } from '../../../../design/components/ChoiceNav.showcase.tsx';
export { ChoiceRowsShowcase } from '../../../../design/components/ChoiceRows.showcase.tsx';
export { ComposerShowcase } from '../../../../design/components/Composer.showcase.tsx';
export { ConsentChipShowcase } from '../../../../design/components/ConsentChip.showcase.tsx';
export { ConsentGridShowcase } from '../../../../design/components/ConsentGrid.showcase.tsx';
export { ConversationRowShowcase } from '../../../../design/components/ConversationRow.showcase.tsx';
export { DialShowcase } from '../../../../design/components/Dial.showcase.tsx';
export { DraftCardShowcase } from '../../../../design/components/DraftCard.showcase.tsx';
export { EmptyStateShowcase } from '../../../../design/components/EmptyState.showcase.tsx';
export { FaceShowcase } from '../../../../design/components/Face.showcase.tsx';
export { FactRowsShowcase } from '../../../../design/components/FactRows.showcase.tsx';
export { FigureShowcase } from '../../../../design/components/Figure.showcase.tsx';
export { FilterBarShowcase } from '../../../../design/components/FilterBar.showcase.tsx';
export { GateRowShowcase } from '../../../../design/components/GateRow.showcase.tsx';
export { KeyboardSafeShowcase } from '../../../../design/components/KeyboardSafe.showcase.tsx';
export { ListDetailShowcase } from '../../../../design/components/ListDetail.showcase.tsx';
export { MailBodyShowcase } from '../../../../design/components/MailBody.showcase.tsx';
export { MenuRowsShowcase } from '../../../../design/components/MenuRows.showcase.tsx';
export { MessageBubbleShowcase } from '../../../../design/components/MessageBubble.showcase.tsx';
export { OwnerLineShowcase } from '../../../../design/components/OwnerLine.showcase.tsx';
export { PlaybookTileShowcase } from '../../../../design/components/PlaybookTile.showcase.tsx';
export { ProfileHeaderShowcase } from '../../../../design/components/ProfileHeader.showcase.tsx';
export { RecipeShowcase } from '../../../../design/components/Recipe.showcase.tsx';
export { ResultsShowcase } from '../../../../design/components/Results.showcase.tsx';
export { SearchFieldShowcase } from '../../../../design/components/SearchField.showcase.tsx';
export { SelectableListShowcase } from '../../../../design/components/SelectableList.showcase.tsx';
export { SideRailShowcase } from '../../../../design/components/SideRail.showcase.tsx';
export { StateLineShowcase } from '../../../../design/components/StateLine.showcase.tsx';
export { StatusChipShowcase } from '../../../../design/components/StatusChip.showcase.tsx';
export { TabBarShowcase } from '../../../../design/components/TabBar.showcase.tsx';
export { TemplatePickerShowcase } from '../../../../design/components/TemplatePicker.showcase.tsx';
export { TimelineShowcase } from '../../../../design/components/Timeline.showcase.tsx';
export { ToastShowcase } from '../../../../design/components/Toast.showcase.tsx';
export { WorkspaceRowShowcase } from '../../../../design/components/WorkspaceRow.showcase.tsx';
export { WritingFieldShowcase } from '../../../../design/components/WritingField.showcase.tsx';
export { ConfirmedView } from '../screens/ConfirmedView.tsx';
export { ConsentView } from '../screens/ConsentView.tsx';
export { DomainView } from '../screens/DomainView.tsx';
export { EventsView } from '../screens/EventsView.tsx';
export { FirstEmailView } from '../screens/FirstEmailView.tsx';
export { GetStartedView } from '../screens/GetStartedView.tsx';
export { HomeView } from '../screens/HomeView.tsx';
export { ImportFileView } from '../screens/ImportFileView.tsx';
export { ImportReviewView } from '../screens/ImportReviewView.tsx';
export { ImportSourceView } from '../screens/ImportSourceView.tsx';
export { JoinView } from '../screens/JoinView.tsx';
export { PeopleView } from '../screens/PeopleView.tsx';
export { PersonView } from '../screens/PersonView.tsx';
export { PreferencesView } from '../screens/PreferencesView.tsx';
export { QuestionsView } from '../screens/QuestionsView.tsx';
export { StripeView } from '../screens/StripeView.tsx';
export { ShellAiDialView, ShellAiRecordView } from '../screens/shell-ai-views.tsx';
export {
  ShellFlowNewView,
  ShellFlowPeopleView,
  ShellFlowsView,
  ShellFlowView,
  ShellLookItemView,
  ShellLookView,
  ShellTemplatesView,
  ShellTemplateView,
} from '../screens/shell-flows-views.tsx';
export { ShellInboxView } from '../screens/shell-inbox-views.tsx';
export {
  ShellKnowsFactView,
  ShellKnowsItemView,
  ShellKnowsView,
} from '../screens/shell-knows-views.tsx';
export { ShellOnceView } from '../screens/shell-once-views.tsx';
export { ShellPlaybooksView, ShellPlaybookView } from '../screens/shell-playbook-views.tsx';
export {
  ShellPrivacyFindView,
  ShellPrivacyPersonView,
  ShellPrivacyView,
} from '../screens/shell-privacy-views.tsx';
export {
  ShellSendView,
  ShellUpdateCardView,
  ShellUpdatePeopleView,
  ShellUpdateResultsView,
  ShellUpdateView,
} from '../screens/shell-send-views.tsx';
export { ShellAlertsView } from '../screens/shell-sendas-views.tsx';
export {
  ShellTeamInviteView,
  ShellTeamPersonView,
  ShellTeamSentView,
  ShellTeamView,
} from '../screens/shell-team-views.tsx';
export {
  ShellLimitsView,
  ShellPostalView,
  ShellTopicAddView,
  ShellTopicsView,
  ShellTopicView,
} from '../screens/shell-topics-views.tsx';
export {
  ShellAddMoneyView,
  ShellBalanceView,
  ShellBusinessView,
  ShellConsentView,
  ShellDomainTaskView,
  ShellForwardView,
  ShellHomeView,
  ShellImportTaskView,
  ShellLinesView,
  ShellLineView,
  ShellMoreView,
  ShellPeopleView,
  ShellPersonView,
  ShellSectionView,
  ShellWorkspacesView,
} from '../screens/shell-views.tsx';
export { UnderstoodView } from '../screens/UnderstoodView.tsx';
export { WaitlistPageView } from '../screens/WaitlistPageView.tsx';
export { WebsiteView } from '../screens/WebsiteView.tsx';
export { WorkspacesView } from '../screens/WorkspacesView.tsx';
