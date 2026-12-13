/*
 * @Author: 卓文理
 * @Email: 531840344@qq.com
 * @Date: 2018-01-17 15:44:45
 */

import Vue from 'vue';
import {
    Autocomplete, Button, Card, Dropdown, DropdownItem, DropdownMenu, Form, FormItem,
    Message, Notification, Option, RadioButton, RadioGroup, Select, Switch,
} from 'element-ui';

import store from './vuex';
import './stylesheet/index.sass';
import main from './views/main.vue';
import i18n from './lang';

Vue.config.devtools = process.env.NODE_ENV !== 'production';

[
    Autocomplete, Button, Card, Dropdown, DropdownItem, DropdownMenu, Form, FormItem,
    Option, RadioButton, RadioGroup, Select, Switch,
].forEach(component => Vue.use(component));
Vue.prototype.$message = Message;
Vue.prototype.$notify = Notification;

export default new Vue({
    i18n,
    store,
    render: c => c(main)
}).$mount('#app');
