// Words on a button that she keeps off.

package act

import "regexp"

// Spending, deleting, writing to people and signing in, as a button may
// put it. A word too many only makes her stop.
var button = regexp.MustCompile(`(?i)买|付|充|支付|钱|元|¥|￥|\$|价|订阅|会员|下单|结账|删|清空|清除|抹|销毁|覆盖|密码|登录|登陆|注册|发送|发布|分享|评论|转账|\b(buy|purchase|pay|checkout|subscribe|order|delete|erase|remove|wipe|overwrite|reset|password|log ?in|sign ?in|sign ?up|send|post|share)\b`)

// Harmful says whether words on a target are about spending, deleting, sending
// or signing in.
func Harmful(words string) bool { return button.MatchString(words) }
