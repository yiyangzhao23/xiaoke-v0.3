// The one sample rate of her voice, and sound of another rate changed to it.

package provider

import "math"

// Rate is how many samples a second her voice has, whatever a service sends:
// the page plays it at this rate.
const Rate = 24000

// resampler turns sound of another rate into ours while it still comes in.
type resampler struct {
	step float64 // samples of theirs for one of ours
	at   float64 // where in held the next one begins
	held []int16
}

func (r *resampler) feed(in []int16) []int16 {
	if r.step == 1 {
		return in
	}
	r.held = append(r.held, in...)
	var out []int16
	for int(r.at+max(r.step, 1)) < len(r.held) {
		out = append(out, r.sample())
		r.at += r.step
	}
	gone := int(r.at)
	r.held = append([]int16(nil), r.held[gone:]...)
	r.at -= float64(gone)
	return out
}

// sample is a point between two of theirs, or the mean of those it stands for.
func (r *resampler) sample() int16 {
	i := int(r.at)
	if r.step < 1 {
		f := r.at - float64(i)
		return int16(math.Round(float64(r.held[i])*(1-f) + float64(r.held[i+1])*f))
	}
	sum, n := 0, 0
	for _, v := range r.held[i:int(r.at+r.step)] {
		sum += int(v)
		n++
	}
	return int16(sum / n)
}
