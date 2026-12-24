// The addresses that a service may have.

package provider

import (
	"errors"
	"net"
	"net/url"
)

// ErrAddress is what is wrong with an address that may not be used.
var ErrAddress = errors.New("the address must begin with https://")

// CheckAddress says whether a service may be used: a secret only travels
// encrypted, or stays on this computer.
func CheckAddress(address string) error {
	u, err := url.Parse(address)
	if err != nil || u.Host == "" || u.User != nil || u.RawQuery != "" || len(address) > 500 ||
		u.Scheme != "https" && !(u.Scheme == "http" && loopback(address)) {
		return ErrAddress
	}
	return nil
}

func loopback(address string) bool {
	u, err := url.Parse(address)
	if err != nil {
		return false
	}
	ip := net.ParseIP(u.Hostname())
	return u.Hostname() == "localhost" || ip != nil && ip.IsLoopback()
}
