import { AlertsProvider } from '@dhis2/app-service-alerts'
import { CssReset, CssVariables } from '@dhis2/ui'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/roboto/300.css'
import '@fontsource/roboto/400.css'
import '@fontsource/roboto/400-italic.css'
import '@fontsource/roboto/500.css'
import '@fontsource/roboto/700.css'
import { ReactElement } from 'react'
import { createBrowserRouter, createRoutesFromElements, Route, RouterProvider } from 'react-router-dom'
import { Alerts, AuthProvider, ErrorView, Layout, NotificationsProvider, PublicLayout, StacksProvider } from '../components/index.ts'
import { BackendGaps } from '../prototype/backend-gaps.tsx'
import { InstanceTabsLab } from '../prototype/instance-tabs/instance-tabs-lab.tsx'
import { ClusterDetails } from '../views/clusters/cluster-details.tsx'
import { ClustersList } from '../views/clusters/clusters-list.tsx'
import { DatabaseDetails } from '../views/databases/database-details.tsx'
import {
    DatabasesList,
    DeploymentDetails,
    EditDhis2V2Instance,
    GroupDetails,
    GroupsList,
    InstancesList,
    NewDhis2V2Instance,
    NotFound,
    PresetDetails,
    PresetForm,
    PresetsList,
    RequestPasswordReset,
    ResetPassword,
    SignUp,
    StackDetails,
    StacksList,
    UserDetails,
    UsersList,
    Validate,
    ValidateSuccess,
} from '../views/index.ts'
import { InstancesTable } from '../views/public-instances/index.ts'

let routes: ReactElement
if (location.hostname === 'play.dhis2.org') {
    routes = (
        <Route element={<PublicLayout />}>
            <Route path="/" element={<InstancesTable />} />
        </Route>
    )
} else {
    routes = (
        <Route>
            <Route path="/public" element={<PublicLayout />}>
                <Route path="instances" element={<InstancesTable />} />
            </Route>
            <Route path="/sign-up" element={<SignUp />} />
            <Route path="/request-password-reset" element={<RequestPasswordReset />} />
            <Route path="/reset-password/:token" element={<ResetPassword />} />
            <Route path="/validate/success" element={<ValidateSuccess />} />
            <Route path="/validate/:token" element={<Validate />} />

            <Route element={<AuthProvider />}>
                <Route element={<StacksProvider />}>
                    <Route element={<NotificationsProvider />}>
                        <Route errorElement={<ErrorView />} path="/" element={<Layout />}>
                            <Route path="/stacks" element={<StacksList />} />
                            <Route path="/stacks/:name" element={<StackDetails />} />
                            <Route path="/instances" element={<InstancesList />} />
                            <Route path="/presets" element={<PresetsList />} />
                            <Route path="/presets/new" element={<PresetForm />} />
                            <Route path="/presets/:id" element={<PresetDetails />} />
                            <Route path="/presets/:id/edit" element={<PresetForm />} />
                            <Route path="/databases" element={<DatabasesList />} />
                            <Route path="/databases/:id" element={<DatabaseDetails />} />
                            <Route path="/clusters" element={<ClustersList />} />
                            <Route path="/clusters/:id" element={<ClusterDetails />} />
                            <Route path="/instances/new" element={<NewDhis2V2Instance />} />
                            <Route path="/instances/:id/details" element={<DeploymentDetails />} />
                            <Route path="/instances/:id/edit" element={<EditDhis2V2Instance />} />
                            <Route path="/groups" element={<GroupsList />} />
                            <Route path="/groups/:name" element={<GroupDetails />} />
                            <Route path="/users" element={<UsersList />} />
                            <Route path="/users/:id" element={<UserDetails />} />
                            <Route path="/prototype/gaps" element={<BackendGaps />} />
                            <Route path="/prototype/instance-tabs/:id" element={<InstanceTabsLab />} />
                        </Route>
                    </Route>
                </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
        </Route>
    )
}

const router = createBrowserRouter(createRoutesFromElements(routes))

export const App = () => (
    <AlertsProvider
        plugin={false}
        // eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
        parentAlertsAdd={undefined as Function}
        showAlertsInPlugin={false}
    >
        <CssReset />
        <CssVariables colors theme layers spacers elevations />
        <RouterProvider router={router} />
        <Alerts />
    </AlertsProvider>
)
